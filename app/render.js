'use strict';
/* 元素 → 画面。所有矢量元素共用 drawContent：
   屏幕上直接按任意倍率画（清晰预览）；打印时先放大 4 倍画，再缩回打印点并二值化。 */
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)), uid=()=>Math.random().toString(36).slice(2,10);
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,w);c.height=Math.max(1,h);return c;};
const mctx=canvas(1,1).getContext('2d'), BLEED=8, INVPAD=6, INK='#14182b';

/* ===== 字体 ===== 内置字体按字分片，用到哪些字才加载哪些 */
const BUNDLED=[
  ['Smiley','得意黑','标题'],['ChillRound','寒蝉全圆体','圆润'],['HuangYou','站酷庆科黄油体','圆润'],['KuaiLe','站酷快乐体','可爱'],
  ['WenKai','霞鹜文楷','文艺'],['XiaoWei','站酷小薇','文艺'],['MaShan','马善政楷书','手写'],['ZhiMang','志莽行书','手写'],
  ['FusionPixel','缝合像素','像素'],['PressStart','Press Start','像素'],['Bebas','Bebas Neue','数字英文'],['Fredoka','Fredoka','数字英文'],['Pacifico','Pacifico','数字英文'],['Caveat','Caveat','数字英文'],
];
const SYSTEM=[['Microsoft YaHei','微软雅黑'],['HarmonyOS Sans SC','鸿蒙黑体'],['SimHei','黑体'],['DengXian','等线'],['Noto Sans SC','思源黑体'],['Noto Serif SC','思源宋体'],['Source Han Serif SC Heavy','思源宋体 特粗'],['SimSun','宋体'],['KaiTi','楷体'],['FangSong','仿宋'],['PingFang SC','苹方'],['Arial','Arial'],['Arial Black','Arial Black'],['Georgia','Georgia'],['Consolas','Consolas'],['Impact','Impact']];
const isBundled=f=>BUNDLED.some(b=>b[0]===f);
const fontName=f=>(BUNDLED.find(b=>b[0]===f)||SYSTEM.find(s=>s[0]===f)||[0,f])[1];
const fontOf=e=>`${e.italic?'italic ':''}${e.bold?700:400} ${e.size}px "${e.font.replace(/["\\]/g,'')}","Microsoft YaHei",sans-serif`;
let fontEpoch=0;const fontAsked=new Map();
/* 返回等待中的 Promise；全部就绪时返回 null */
function needFonts(els){
  const wait=[];
  for(const e of els){if(e.type!=='text'||!isBundled(e.font))continue;
    const key=`${e.font}|${e.bold?700:400}|`,chars=[...new Set(e.text)].filter(c=>!fontAsked.has(key+c));
    if(chars.length){const p=document.fonts.load(`${e.bold?700:400} 40px "${e.font}"`,chars.join('')).catch(()=>{}).then(()=>{for(const c of chars)fontAsked.set(key+c,true);fontEpoch++;});for(const c of chars)fontAsked.set(key+c,p);wait.push(p);}
    for(const c of new Set(e.text)){const p=fontAsked.get(key+c);if(p&&p!==true&&!wait.includes(p))wait.push(p);}}
  return wait.length?Promise.all(wait):null;
}

/* ===== 文字排版 ===== */
function layoutText(e,maxW){
  mctx.font=fontOf(e);mctx.letterSpacing=(e.ls||0)+'px';
  const width=s=>mctx.measureText(s).width,pad=e.tone==='inv'?INVPAD:0,room=maxW-2*pad,lines=[];
  for(const para of e.text.split('\n')){
    if(!maxW){lines.push(para);continue;}
    let line='';
    for(const tok of para.match(/[A-Za-z0-9_.,:;'"!?%@#&()\/+\-]+|\s+|[\s\S]/gu)||['']){
      if(width(line+tok)<=room){line+=tok;continue;}
      if(line.trim()){lines.push(line.trimEnd());line='';}
      if(width(tok)<=room){line=tok.trimStart();continue;}
      for(const ch of tok){if(line&&width(line+ch)>room){lines.push(line);line='';}line+=ch;}
    }
    lines.push(line);
  }
  const lh=e.size*e.lh;
  return {lines,lh,pad,widths:lines.map(width),w:maxW||Math.max(8,Math.ceil(Math.max(...lines.map(width))))+2*pad,h:Math.max(4,Math.ceil(lines.length*lh))};
}
function drawText(g,e,cw){
  const L=layoutText(e,e.wrap?cw:0);g.font=fontOf(e);g.letterSpacing=(e.ls||0)+'px';g.textBaseline='alphabetic';
  const m=g.measureText('国Ag'),a=m.fontBoundingBoxAscent,d=m.fontBoundingBoxDescent;
  L.lines.forEach((t,i)=>{const x=e.align==='center'?(cw-L.widths[i])/2:e.align==='right'?cw-L.pad-L.widths[i]:L.pad;g.fillText(t,x,i*L.lh+(L.lh+a-d)/2);});
}
const iconPath=new Map(),pathOf=(k,line)=>{const id=k+(line?'|':'');let p=iconPath.get(id);if(!p)iconPath.set(id,p=new Path2D((line?ICONS_LINE:ICONS)[k]));return p;};
/* 只画图形本身，颜色由调用方设好 */
function drawContent(g,e,cw,ch){
  if(e.type==='text')drawText(g,e,cw);
  else if(e.type==='icon'){const s=Math.min(cw,ch);g.translate((cw-s)/2,(ch-s)/2);g.scale(s/232,s/232);g.translate(-12,-12);g.fill(pathOf(e.name,e.line));}
  else if(e.type==='deco')DECO[e.kind].draw(g,cw,ch,e.t,e.fill);
  else if(e.type==='screw')SCREW.draw(g,e,cw,ch);
  else if(e.type==='rect'){const o=e.fill?0:e.stroke/2;g.beginPath();g.roundRect(o,o,Math.max(.01,cw-2*o),Math.max(.01,ch-2*o),clamp(e.radius-o,0,Math.min(cw,ch)/2));if(e.fill)g.fill();else{g.lineWidth=e.stroke;g.stroke();}}
}

/* ===== 打印点阵 ===== 0 透明 1 黑 2 白 */
function vectorLayer(e,cw,ch,ink){
  const S=4,W=cw+2*BLEED,H=ch+2*BLEED,big=canvas(W*S,H*S),g=big.getContext('2d');
  g.scale(S,S);g.translate(BLEED,BLEED);g.fillStyle=g.strokeStyle='#000';drawContent(g,e,cw,ch);
  const small=canvas(W,H),q=small.getContext('2d',{willReadFrequently:true});q.imageSmoothingQuality='high';q.drawImage(big,0,0,W,H);
  const px=q.getImageData(0,0,W,H).data,out=new Uint8Array(W*H),cut=e.type==='text'?ink:128;
  for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i++){const on=px[i*4+3]>=cut;
    if(e.tone==='inv'){if(x>=BLEED&&y>=BLEED&&x<W-BLEED&&y<H-BLEED)out[i]=on?2:1;}else out[i]=on?(e.tone==='w'?2:1):0;}
  return {w:W,h:H,o:BLEED,d:out};
}
function qrLayer(e,cw,ch){
  if(!e.text)throw Error('二维码内容为空');
  const q=QR.make(e.text,e.ecc),k=Math.floor(Math.min(cw,ch)/q.n);
  if(k<1)throw Error('二维码框太小，拉大一些或缩短内容');
  const s=q.n*k,ox=(cw-s)>>1,oy=(ch-s)>>1,d=new Uint8Array(cw*ch);
  for(let y=0;y<s;y++)for(let x=0;x<s;x++)d[(y+oy)*cw+x+ox]=q.m[(y/k|0)*q.n+(x/k|0)]?1:2;
  return {w:cw,h:ch,o:0,d,info:`${q.n}×${q.n} 格，每格 ${k} 点（${mm(k)} mm）`,warn:k<3?`二维码每格只有 ${k} 点，${k<2?'很可能扫不出来':'手机可能不好扫'}，建议拉大或缩短内容`:''};
}
const barText=(text,th)=>({type:'text',text,font:'Arial',size:th,lh:1,align:'center',bold:false,wrap:true});
function barLayer(e,cw,ch,ink){
  const {mods}=code128(e.text),k=Math.floor(cw/mods.length);
  if(k<1)throw Error(`条形码太窄，至少需要 ${mm(mods.length)} mm 宽`);
  const d=new Uint8Array(cw*ch),s=mods.length*k,ox=(cw-s)>>1,th=e.label?clamp(Math.round(ch*.28),14,26):0,bh=Math.max(4,ch-th);
  for(let y=0;y<bh;y++)for(let x=0;x<s;x++)d[y*cw+x+ox]=mods[x/k|0]?1:2;
  if(th){const t=vectorLayer(barText(e.text,th),cw,th,ink);
    for(let y=0;y<t.h;y++)for(let x=0;x<t.w;x++){const X=x-t.o,Y=y-t.o+bh;if(t.d[y*t.w+x]&&X>=0&&X<cw&&Y>=bh&&Y<ch)d[Y*cw+X]=1;}}
  return {w:cw,h:ch,o:0,d,th,info:`Code 128，最细条 ${k} 点（${mm(k)} mm）`,warn:k<2?`条形码最细条只有 1 点，扫码枪可能读不出，建议拉宽到 ${mm(mods.length*2)} mm`:''};
}
const images=new Map();let onImage=()=>{};
function getImage(src){
  let r=images.get(src);
  if(!r){const im=new Image();r={im,ok:false};images.set(src,r);r.done=new Promise(res=>{im.onload=()=>{r.ok=true;res();onImage();};im.onerror=()=>{r.bad=true;res();onImage();};});im.src=src;}
  return r;
}
function imgLayer(e,cw,ch){
  const r=getImage(e.src),d=new Uint8Array(cw*ch);
  if(r.bad)throw Error('这张图片无法读取');
  if(!r.ok)return {w:cw,h:ch,o:0,d,pending:true};
  const c=canvas(cw,ch),g=c.getContext('2d',{willReadFrequently:true});g.fillStyle='#fff';g.fillRect(0,0,cw,ch);g.imageSmoothingQuality='high';g.drawImage(r.im,0,0,cw,ch);
  const px=g.getImageData(0,0,cw,ch).data,v=new Float32Array(cw*ch);
  for(let i=0;i<v.length;i++){const l=.299*px[i*4]+.587*px[i*4+1]+.114*px[i*4+2];v[i]=(e.inv?255-l:l)+(e.dither?128-e.th:0);}
  const T=e.dither?128:e.th;
  for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){const i=y*cw+x,on=v[i]<T;d[i]=on?1:0;
    if(e.dither){const er=v[i]-(on?0:255);if(x+1<cw)v[i+1]+=er*7/16;if(y+1<ch){if(x)v[i+cw-1]+=er*3/16;v[i+cw]+=er*5/16;if(x+1<cw)v[i+cw+1]+=er/16;}}}
  return {w:cw,h:ch,o:0,d};
}
function turn(l,rot){
  if(!rot)return l;
  const {w,h,d}=l,W=rot%180?h:w,H=rot%180?w:h,o=new Uint8Array(W*H);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=d[y*w+x];if(v)o[rot===90?x*W+h-1-y:rot===180?(h-1-y)*W+w-1-x:(w-1-x)*W+y]=v;}
  return {...l,w:W,h:H,d:o};
}
const cache=new Map();
function layerOf(e,ink){
  const key=JSON.stringify([ink,fontEpoch,{...e,x:0,y:0,id:0}]);let l=cache.get(key);
  if(l)return l;
  const cw=e.rot%180?e.h:e.w,ch=e.rot%180?e.w:e.h,f={qr:qrLayer,bar:barLayer,img:imgLayer}[e.type]||vectorLayer;
  try{l=turn(f(e,cw,ch,ink),e.rot);}catch(x){l={w:1,h:1,o:0,d:new Uint8Array(1),err:x.message};}
  if(!l.pending){if(cache.size>300)cache.delete(cache.keys().next().value);cache.set(key,l);}
  return l;
}

/* ===== 变量、尺寸、合成 ===== */
function resolve(el,ctx){const e={...el};if('text' in e)e.text=fill(e.text,ctx);if(e.type==='text')fitText(e);else if(e.type==='screw')fitScrew(e);return e;}
function fitText(e){
  const side=e.rot%180!==0,m=layoutText(e,e.wrap?(side?e.h:e.w):0),nw=side?m.h:m.w,nh=side?m.w:m.h;
  let k=e.align==='center'?.5:e.align==='right'?1:0;if(e.rot>=180)k=1-k;
  if(e.w!=null){ // 沿文字方向按对齐方式伸缩，行数变化时以中线为准上下伸展
    const mid=(p,o,n)=>o===n?p:Math.max(p<0?p:0,Math.round(p+(o-n)/2));
    if(side){e.y=Math.round(e.y+(e.h-nh)*k);e.x=mid(e.x,e.w,nw);}else{e.x=Math.round(e.x+(e.w-nw)*k);e.y=mid(e.y,e.h,nh);}}
  e.w=nw;e.h=nh;
}
function layout(doc,ctx){
  const view=doc.els.map(e=>resolve(e,ctx)),pins=new Map();let right=0;
  for(const e of view)if(e.cx)pins.has(e.cx)?pins.get(e.cx).push(e):pins.set(e.cx,[e]);else right=Math.max(right,e.x+e.w);
  // 居中的内容（cx 相同的一起移动）不参与“最右边在哪”，只要求左右都留得下留白；长度定了再摆到正中
  const mids=[...pins.values()].map(els=>{const x=Math.min(...els.map(e=>e.x));return {els,x,w:Math.max(...els.map(e=>e.x+e.w))-x};});
  const len=Math.round(doc.auto?clamp(Math.max(right+doc.pad,...mids.map(m=>m.w+2*doc.pad)),MIN_LEN,MAX_LEN):doc.len);
  for(const m of mids){const d=Math.round((len-m.w)/2-m.x);for(const e of m.els)e.x+=d;}
  return {view,len};
}
function compose(doc,view,len){
  const out=new Uint8Array(len*HEAD);
  for(const e of view){const l=layerOf(e,doc.ink);
    for(let y=0;y<l.h;y++){const Y=e.y-l.o+y;if(Y<0||Y>=HEAD)continue;
      for(let x=0;x<l.w;x++){const v=l.d[y*l.w+x],X=e.x-l.o+x;if(v&&X>=0&&X<len)out[Y*len+X]=v===1?1:0;}}}
  return out;
}
/* 打印点阵画到画布；背景透明，纸色由 CSS 决定。solid 时铺白底（导出用） */
function paintDots(c,mono,len,scale=1,solid=false){
  const t=canvas(len,HEAD),g=t.getContext('2d'),im=g.createImageData(len,HEAD);
  for(let i=0;i<mono.length;i++)if(mono[i])im.data.set([20,24,43,255],i*4);else if(solid)im.data.set([255,255,255,255],i*4);
  if(solid)for(let i=0;i<mono.length;i++)if(mono[i])im.data.set([0,0,0,255],i*4);
  g.putImageData(im,0,0);c.width=Math.round(len*scale);c.height=Math.round(HEAD*scale);const q=c.getContext('2d');q.imageSmoothingEnabled=false;q.drawImage(t,0,0,c.width,c.height);
}
/* 清晰预览：矢量元素按屏幕倍率重画，二维码、条码和图片用真实点阵 */
function paintSmooth(c,doc,view,len,scale){
  c.width=Math.max(1,Math.round(len*scale));c.height=Math.round(HEAD*scale);const g=c.getContext('2d');g.scale(c.width/len,c.height/HEAD);
  for(const e of view){
    const cw=e.rot%180?e.h:e.w,ch=e.rot%180?e.w:e.h,place=()=>{g.save();g.translate(e.x+e.w/2,e.y+e.h/2);g.rotate(e.rot*Math.PI/180);g.translate(-cw/2,-ch/2);};
    if(['qr','bar','img'].includes(e.type)){
      const l=layerOf({...e,rot:0,w:cw,h:ch},doc.ink);if(l.err)continue;
      l.pics??=[2,1].map(v=>{if(v===2&&!l.d.includes(2))return null;const k=canvas(l.w,l.h),q=k.getContext('2d'),im=q.createImageData(l.w,l.h);l.d.forEach((x,i)=>{if(x===v)im.data.set([20,24,43,255],i*4);});q.putImageData(im,0,0);return k;});
      place();g.imageSmoothingEnabled=e.type==='img';if(l.th){g.save();g.translate(0,ch-l.th);g.fillStyle=INK;drawText(g,barText(e.text,l.th),cw);g.restore();g.beginPath();g.rect(0,0,cw,ch-l.th);g.clip();}if(l.pics[0]){g.globalCompositeOperation='destination-out';g.drawImage(l.pics[0],0,0);g.globalCompositeOperation='source-over';}g.drawImage(l.pics[1],0,0);g.restore();continue;}
    if(e.type==='screw'&&layerOf(e,doc.ink).err)continue;
    place();g.fillStyle=g.strokeStyle=INK;
    if(e.tone==='inv')g.fillRect(0,0,cw,ch);
    if(e.tone==='inv'||e.tone==='w')g.globalCompositeOperation='destination-out';
    drawContent(g,e,cw,ch);g.restore();}
}
const mm=d=>+(d/DPMM).toFixed(2), PT=DPMM*25.4/72;
