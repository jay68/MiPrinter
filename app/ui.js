'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const ui=k=>`<svg class="u" viewBox="0 0 256 256" aria-hidden="true"><path d="${UI_ICONS[k]}"/></svg>`;
$$('[data-i]').forEach(n=>{n.insertAdjacentHTML('afterbegin',ui(n.dataset.i));if(n.title&&!n.textContent.trim())n.setAttribute('aria-label',n.title);});

/* ===== 状态 ===== */
const ROLLS=[['white','白色','#fff'],['cream','奶黄','#ffeb9e'],['pink','樱粉','#ffcddb'],['blue','天蓝','#bfe0ff'],['green','薄荷','#c6eed1'],['kraft','牛皮纸','#dbb88e'],['clear','透明','linear-gradient(135deg,#fff 45%,#dfe7f6 45% 55%,#fff 55%)']];
let doc,view=[],len=0,mono,sel=new Set(),zoom=1.5,fit=true,row=0,table={cols:[],rows:[]},hist=[],hpos=-1,drag=null,tab='preset',group='',query='',seqStart=1,pixel=false;
const KEY='mijia-label:';
const store={get(k,d){try{return JSON.parse(localStorage.getItem(KEY+k))??d;}catch{return d;}},
  set(k,v){try{localStorage.setItem(KEY+k,JSON.stringify(v));return true;}catch{toast('存储空间已满，这次没有保存。请删掉几个旧标签，或先导出成文件');return false;}}};
const ctxNow=(o={})=>({now:Date.now(),seq:seqStart,row:table.rows[row],...o});
const picked=()=>doc.els.filter(e=>sel.has(e.id)), shown=()=>view.filter(e=>sel.has(e.id));
const uses=re=>doc.els.some(e=>'text' in e&&re.test(e.text));
const usesTable=()=>table.cols.some(c=>doc.els.some(e=>'text' in e&&e.text.includes(`{${c}}`)));
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
let toastT;function toast(t){const n=$('#toast');n.textContent=t;n.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>n.hidden=true,3800);}
const refit=()=>doc.els.forEach(e=>e.type==='text'&&fitText(e));

function load(d,feed=true){
  if(doc)commit();closePrint();doc=d;inside=null;sel.clear();row=0;readTable();fit=true;
  const go=()=>{refit();commit();panel();refresh();if(feed)feedPaper();},p=needFonts(doc.els);p?p.then(go):go();
  showBatch();
}
/* 预设要等字体就绪后再量一次尺寸，否则位置会按替代字体算 */
async function ready(make,ctx){let d=make();ctx??={now:Date.now(),seq:1,row:parseTable(d.data).rows[0]};const p=needFonts([...d.els,...layout(d,ctx).view]);if(p){await p;d=make();}return d;}
function readTable(){table=parseTable(doc.data);row=clamp(row,0,Math.max(0,table.rows.length-1));}
let commitT;
function commit(){clearTimeout(commitT);const s=JSON.stringify(doc);if(hist[hpos]!==s){hist=hist.slice(Math.max(0,hpos-99),hpos+1);hist.push(s);hpos=hist.length-1;store.set('draft',doc);}buttons();}
const commitSoon=()=>{clearTimeout(commitT);commitT=setTimeout(commit,450);};
function travel(d){commit();if(!hist[hpos+d])return;hpos+=d;doc=JSON.parse(hist[hpos]);if(!doc.els.some(e=>outer(e)===inside))inside=null;const ids=new Set(doc.els.map(e=>e.id));sel=new Set([...sel].filter(i=>ids.has(i)));readTable();store.set('draft',doc);panel();refresh();buttons();showBatch();}
function buttons(){$('#undo').disabled=hpos<=0;$('#redo').disabled=hpos>=hist.length-1;}

/* ===== 画布 ===== */
let queued=false;
onImage=()=>{refresh();if(tab==='mine')later('mine',goods);};
function refresh(){if(queued||!doc)return;queued=true;requestAnimationFrame(()=>{queued=false;draw();});}
const timers={};function later(k,fn,ms=60){clearTimeout(timers[k]);timers[k]=setTimeout(fn,ms);}
function draw(){
  let l=layout(doc,ctxNow());const p=needFonts(l.view);if(p)p.then(()=>{refit();refresh();});
  view=l.view;len=l.len;mono=compose(doc,view,len);
  const s=$('#stage'),PAPER=HEAD+2*EDGE;
  if(fit&&!drag)zoom=clamp(Math.min((s.clientWidth-132-92)/len,((s.clientHeight-104)/1.42-34)/PAPER),.35,2.1);
  s.classList.toggle('fit',fit);
  const z=zoom,dpr=devicePixelRatio;
  if(pixel)paintDots($('#dots'),mono,len,clamp(Math.ceil(z*dpr),1,8));else paintSmooth($('#dots'),doc,view,len,Math.min(z*dpr,8));
  $('#mat').style.setProperty('--tape',PAPER*z+'px');
  $('#paper').style.cssText=`width:${len*z}px;height:${PAPER*z}px`;
  $('#area').style.cssText=`top:${EDGE*z}px;width:${len*z}px;height:${HEAD*z}px`;
  const R=$('#ruler');R.style.setProperty('--mm1',z*8+'px');R.style.setProperty('--mm5',z*40+'px');
  const every=z*80<34?20:10;let r='';for(let i=0;i<=len/DPMM;i+=every)r+=`<b style="left:${i*z*8}px">${i}</b>`;R.innerHTML=r;
  $('#size').innerHTML=`${(len/DPMM).toFixed(1)}<small>mm${doc.auto?' 自动长度':''}</small>`;
  overlay();warnings();syncPanel();later('font',syncFonts,40);
  const many=table.rows.length>0;$('#rownav').hidden=!many;if(many)$('#rowlab').textContent=`${row+1} / ${table.rows.length} 行`;
  $('#name').value===doc.name||document.activeElement===$('#name')||($('#name').value=doc.name);
}
/* 纸从打印机里吐出来 */
function feedPaper(ms=620){if(calm)return;requestAnimationFrame(()=>requestAnimationFrame(()=>{for(const n of ['#paper','#ruler','#size'])$(n).animate([{transform:`translateX(${-len*zoom-20}px)`},{transform:'none'}],{duration:ms,easing:ms>1000?'linear':'cubic-bezier(.16,.84,.24,1)'});}));}
const HANDLES={text:['nw','ne','se','sw'],img:['nw','ne','se','sw'],qr:['nw','ne','se','sw'],icon:['nw','ne','se','sw'],bar:['nw','n','ne','e','se','s','sw','w'],screw:['nw','ne','se','sw'],rect:['nw','n','ne','e','se','s','sw','w'],deco:['nw','n','ne','e','se','s','sw','w']};
let hover=null,guides=[],marq=null;

/* ===== 组合与居中 =====
   e.g  由外到内的组合编号，点其中一个就选中整组；双击进入组合（inside），可单独选里面的元素
   e.cx 持续水平居中：编号相同的内容当作一个整体，由 layout() 摆在标签正中 */
let inside=null;
const outer=e=>e.g?.[0], grouped=e=>outer(e)&&outer(e)!==inside;
const mates=e=>grouped(e)?doc.els.filter(x=>outer(x)===outer(e)):[e];
function units(list){const m=new Map();for(const e of list){const k=grouped(e)?'g:'+outer(e):e.id;m.has(k)?m.get(k).push(e):m.set(k,[e]);}return [...m.values()].map(els=>({els,...bounds(els)}));}
function selectEl(e,shift){
  if(inside&&outer(e)!==inside)inside=null;
  const ids=mates(e).map(x=>x.id),has=ids.every(i=>sel.has(i));
  if(shift)for(const i of ids)has?sel.delete(i):sel.add(i);else if(!has)sel=new Set(ids);
}
/* 复制出来的内容要有自己的组合编号；在组合里复制单个元素则仍留在原组合 */
function cloneEls(list){const m=new Map(),id=k=>m.get(k)??(m.set(k,uid()),m.get(k));return list.map(e=>{const c={...e,id:uid()};if(e.g)c.g=e.g[0]===inside?[...e.g]:e.g.map(id);if(e.cx)c.cx=id(e.cx);return c;});}
/* 只剩一个成员的组合没有意义，自动解散 */
function tidyGroups(){for(let again=true;again;){again=false;const n=new Map();for(const e of doc.els)if(outer(e))n.set(outer(e),(n.get(outer(e))||0)+1);
  for(const e of doc.els)if(n.get(outer(e))===1){if(outer(e)===inside)inside=null;e.g=e.g.slice(1);if(!e.g.length)delete e.g;again=true;}}}
function makeGroup(){
  const s=picked();if(units(s).length<2)return toast('先选中两个以上的元素，再组合');
  unpin(s);const id=uid(),whole=new Set(s.filter(e=>outer(e)&&doc.els.every(x=>outer(x)!==outer(e)||sel.has(x.id))).map(outer));
  for(const e of s)e.g=[id,...(whole.has(outer(e))?e.g:[])];
  inside=null;tidyGroups();commit();panel();refresh();
}
function breakGroup(){
  const ids=new Set(picked().map(outer).filter(Boolean));if(!ids.size)return;const s=doc.els.filter(e=>ids.has(outer(e)));
  unpin(s);for(const e of s){e.g=e.g.slice(1);if(!e.g.length)delete e.g;}
  inside=null;sel=new Set(s.map(e=>e.id));commit();panel();refresh();
}
const pinned=list=>list.length>0&&list.every(e=>e.cx&&e.cx===list[0].cx);
function pin(list){unpin(list);const id=uid();for(const e of list)e.cx=id;}
/* 取消居中时停在当前看到的位置；返回原来的编号，便于恢复 */
function unpin(list){
  const keys=new Set(list.map(e=>e.cx).filter(Boolean)),old=new Map();if(!keys.size)return old;
  const ctx=ctxNow(),v=layout(doc,ctx).view;
  doc.els.forEach((e,i)=>{if(keys.has(e.cx)){old.set(e.id,e.cx);e.x+=v[i].x-resolve(e,ctx).x;delete e.cx;}});
  return old;
}
/* 按比例缩放一个元素；o 是缩放前的样子 */
function scaleEl(e,o,k){
  if(e.type==='text'){e.size=clamp(Math.round(o.size*k*2)/2,8,120);if(o.wrap){if(e.rot%180)e.h=Math.round(o.h*k);else e.w=Math.round(o.w*k);}fitText(e);}
  else if(e.type==='screw'){e.k=clamp(+(o.k*k).toFixed(3),.2,4);if(Math.abs(e.k-1)<.03)e.k=1;fitScrew(e);}
  else{e.w=Math.max(1,Math.round(o.w*k));e.h=Math.max(1,Math.round(o.h*k));if(o.stroke)e.stroke=Math.max(1,Math.round(o.stroke*k));if(o.radius)e.radius=o.radius*k;if(o.t)e.t=clamp(+(o.t*k).toFixed(2),1,12);}
}
/* 让元素显示在指定位置：v 是缩放前的显示框，文字按自己的对齐方式找锚点 */
function placeEl(e,v,ax,ay,ox,oy,k){
  const now=resolve(e,ctxNow()),a=e.type==='text'&&e.rot===0?{center:.5,right:1}[e.align]||0:0;
  e.x+=Math.round(ox+(v.x+v.w*a-ax)*k-now.w*a)-now.x;e.y+=Math.round(oy+(v.y+v.h/2-ay)*k-now.h/2)-now.y;
}
const isOut=e=>e.x<0||e.y<0||e.y+e.h>HEAD||e.x+e.w>len;
function overlay(){
  const z=zoom,box=(e,c,inner='')=>`<div class="box ${c}" style="left:${e.x*z}px;top:${e.y*z}px;width:${e.w*z}px;height:${e.h*z}px">${inner}</div>`;
  let h='';const s=shown(),printing=document.body.classList.contains('printing');
  if(!printing&&s.length>1){const b=bounds(s),one=units(s).length===1;h+=box(b,one?'whole':'many',['nw','ne','se','sw'].map(p=>`<div class="h" data-h="${p}" style="left:${p.includes('w')?0:100}%;top:${p.includes('n')?0:100}%;cursor:${p==='nw'||p==='se'?'nwse':'nesw'}-resize"></div>`).join(''));}
  if(!printing&&inside&&s.length===1)h+=box(bounds(view.filter(e=>outer(e)===inside)),'within');
  if(!printing)for(const e of s){let k='';
    if(s.length===1){let hs=[...HANDLES[e.type]];if(e.type==='text')hs.push(...(e.rot%180?['n','s']:['e','w']));
      if(e.h*z<26)hs=hs.filter(p=>p!=='e'&&p!=='w'||e.type==='text');if(e.w*z<26)hs=hs.filter(p=>p!=='n'&&p!=='s'||e.type==='text');
      k=hs.map(p=>`<div class="h${p.length<2?' side':''}${p==='n'||p==='s'?' v':''}" data-h="${p}" style="left:${p.includes('w')?0:p.includes('e')?100:50}%;top:${p.includes('n')?0:p.includes('s')?100:50}%;cursor:${({n:'ns',s:'ns',e:'ew',w:'ew',ne:'nesw',sw:'nesw',nw:'nwse',se:'nwse'})[p]}-resize"></div>`).join('');}
    h+=box(e,(isOut(e)?'out':'')+(s.length>1?' member':''),k);}
  const hv=view.find(e=>e.id===hover);if(hv&&!sel.has(hover)&&!drag){const ids=new Set(mates(hv).map(e=>e.id));h+=box(bounds(view.filter(e=>ids.has(e.id))),'hover');}
  for(const g of guides)h+=g.x!=null?`<div class="guide" style="left:${g.x*z}px;top:${-EDGE*z}px;width:1px;height:${(HEAD+2*EDGE)*z}px"></div>`:`<div class="guide" style="top:${g.y*z}px;left:0;height:1px;width:${len*z}px"></div>`;
  if(marq)h+=`<div id="marq" style="left:${marq.x*z}px;top:${marq.y*z}px;width:${marq.w*z}px;height:${marq.h*z}px"></div>`;
  $('#over').innerHTML=h;
}
/* 只在真正有墨迹落在区域外时提醒，文字框的空白边不算 */
function overflow(e,L){if(!(e.x<4||e.y<4||e.y+e.h>HEAD-4||e.x+e.w>L-4))return false;const l=layerOf(e,doc.ink);for(let y=0;y<l.h;y++)for(let x=0;x<l.w;x++)if(l.d[y*l.w+x]===1){const X=e.x-l.o+x,Y=e.y-l.o+y;if(X<0||Y<0||Y>=HEAD||X>=L)return true;}return false;}
function problems(v,L){const w=[];for(const e of v){const l=layerOf(e,doc.ink);if(l.err||l.warn)w.push(l.err||l.warn);}if(v.some(e=>overflow(e,L)))w.push('有内容超出可打印区域，会被裁掉');return [...new Set(w)];}
function warnings(){$('#warn').innerHTML=problems(view,len).slice(0,3).map(t=>`<div>${esc(t)}</div>`).join('');}

/* ===== 鼠标操作 ===== */
const stage=$('#stage'),at=ev=>{const r=$('#area').getBoundingClientRect();return {x:(ev.clientX-r.left)/zoom,y:(ev.clientY-r.top)/zoom};};
function hit(p){
  const t=3/zoom,hollow=e=>(e.type==='rect'&&!e.fill)||(e.type==='deco'&&DECO[e.kind].group==='frame'&&!e.fill);
  for(let i=view.length-1;i>=0;i--){const e=view[i];
    if(p.x<e.x-t||p.y<e.y-t||p.x>e.x+e.w+t||p.y>e.y+e.h+t)continue;
    if(hollow(e)&&!sel.has(e.id)){const b=Math.max(e.stroke||e.t*2,7/zoom);if(p.x>e.x+b&&p.y>e.y+b&&p.x<e.x+e.w-b&&p.y<e.y+e.h-b)continue;}
    return e;}
  return null;
}
const bounds=a=>{const x=Math.min(...a.map(e=>e.x)),y=Math.min(...a.map(e=>e.y));return {x,y,w:Math.max(...a.map(e=>e.x+e.w))-x,h:Math.max(...a.map(e=>e.y+e.h))-y};};
function snapLines(){const o=view.filter(e=>!sel.has(e.id)),L0=Math.max(0,...o.map(e=>e.x+e.w))+doc.pad;return {
  x:[0,...(doc.auto?(o.length&&L0>=MIN_LEN?[L0/2]:[]):[len/2,len]),...o.flatMap(e=>[e.x,e.x+e.w/2,e.x+e.w])],y:[0,HEAD/2,HEAD,...o.flatMap(e=>[e.y,e.y+e.h/2,e.y+e.h])]};}
function snap(vals,lines,tol){let b=null;for(const v of vals)for(const l of lines){const d=l-v;if(Math.abs(d)<=tol&&(!b||Math.abs(d)<Math.abs(b.d)))b={d,l};}return b;}

stage.addEventListener('pointerdown',ev=>{
  if(ev.button!==0||ev.target.closest('#machine')||ev.target===stage&&(ev.offsetX>stage.clientWidth||ev.offsetY>stage.clientHeight))return;
  if(queued)draw(); // 刚改完还没重画时，别按旧画面判断点到了谁
  stage.focus({preventScroll:true});commit();closePrint();
  const p=at(ev),base=()=>new Map(doc.els.filter(e=>sel.has(e.id)).map(e=>[e.id,{...e}]));
  if(ev.target.dataset.h&&sel.size>1)drag={mode:'scale',h:ev.target.dataset.h,p,box:bounds(shown()),base:base(),views:new Map(shown().map(e=>[e.id,{...e}]))};
  else if(ev.target.dataset.h){const v=shown()[0];drag={mode:'size',h:ev.target.dataset.h,p,box:{x:v.x,y:v.y,w:v.w,h:v.h},base:base()};}
  else if(ev.target.id==='lenh')drag={mode:'len',p,len};
  else{const e=hit(p);
    if(e){selectEl(e,ev.shiftKey);
      panel();if(sel.size)drag={mode:'move',p,base:base(),box:bounds(shown()),copy:ev.altKey};}
    else{if(!ev.shiftKey){sel.clear();inside=null;}panel();drag={mode:'marq',p,keep:new Set(sel)};}}
  if(drag)stage.setPointerCapture(ev.pointerId);
  ev.preventDefault();overlay();
});
stage.addEventListener('pointermove',ev=>{
  const p=at(ev);
  if(!drag){const h=ev.target.closest('#paper')?hit(p)?.id??null:null;if(h!==hover){hover=h;overlay();}return;}
  let dx=p.x-drag.p.x,dy=p.y-drag.p.y;const tol=ev.ctrlKey?0:6/zoom;guides=[];
  if(!drag.live&&Math.hypot(dx,dy)*zoom<3)return;drag.live=true;if(drag.mode!=='marq')document.body.classList.add('dragging');
  if(drag.mode==='move'){
    if(!drag.ready){drag.ready=true;drag.pins=unpin(picked()); // 拖动时先放开居中，只上下移动的话松手再恢复
      if(drag.copy){const c=cloneEls(picked());for(const e of doc.els)if(drag.pins.has(e.id))e.cx=drag.pins.get(e.id);drag.pins=new Map();doc.els.push(...c);sel=new Set(c.map(e=>e.id));}
      drag.base=new Map(picked().map(e=>[e.id,{...e}]));}
    if(ev.shiftKey)Math.abs(dx)>Math.abs(dy)?dy=0:dx=0;
    const b=drag.box,L=snapLines(),sx=snap([b.x+dx,b.x+b.w/2+dx,b.x+b.w+dx],L.x,tol),sy=snap([b.y+dy,b.y+b.h/2+dy,b.y+b.h+dy],L.y,tol);
    if(sx){dx+=sx.d;guides.push({x:sx.l});}if(sy){dy+=sy.d;guides.push({y:sy.l});}
    drag.dx=Math.round(dx);
    for(const e of picked()){const o=drag.base.get(e.id);e.x=Math.round(o.x+dx);e.y=Math.round(o.y+dy);}
  }else if(drag.mode==='size')resize(dx,dy,tol);
  else if(drag.mode==='scale')scaleSel(dx,dy);
  else if(drag.mode==='len'){doc.auto=false;doc.len=clamp(Math.round((drag.len+dx)/4)*4,MIN_LEN,MAX_LEN);}
  else{marq={x:Math.min(p.x,drag.p.x),y:Math.min(p.y,drag.p.y),w:Math.abs(dx),h:Math.abs(dy)};
    sel=new Set(drag.keep);for(const e of view)if(e.x<marq.x+marq.w&&e.x+e.w>marq.x&&e.y<marq.y+marq.h&&e.y+e.h>marq.y)for(const m of mates(e))sel.add(m.id);
    overlay();return;}
  refresh();
});
/* 多选或组合：四角等比缩放，对角不动 */
function scaleSel(dx,dy){
  const b=drag.box,h=drag.h,W=h.includes('w'),N0=h.includes('n'),k=clamp(Math.max((b.w+(W?-dx:dx))/b.w,(b.h+(N0?-dy:dy))/b.h),.1,8),ax=W?b.x+b.w:b.x,ay=N0?b.y+b.h:b.y;
  for(const e of picked()){const o=drag.base.get(e.id);Object.assign(e,o);scaleEl(e,o,k);placeEl(e,drag.views.get(e.id),ax,ay,ax,ay,k);}
}
function resize(dx,dy,tol){
  const e=picked()[0],o=drag.base.get(e.id),b=drag.box,h=drag.h,L=snapLines(),tiny=e.type==='rect'||e.type==='deco';
  const W=h.includes('w'),E=h.includes('e'),N=h.includes('n'),S=h.includes('s'),lock=['text','img','qr','icon','screw'].includes(e.type)&&h.length===2;
  if(!lock){if(W||E){const s=snap([(W?b.x:b.x+b.w)+dx],L.x,tol);if(s){dx+=s.d;guides.push({x:s.l});}}if(N||S){const s=snap([(N?b.y:b.y+b.h)+dy],L.y,tol);if(s){dy+=s.d;guides.push({y:s.l});}}}
  let w=b.w+(E?dx:W?-dx:0),ht=b.h+(S?dy:N?-dy:0);
  if(lock){const k=Math.max(w/b.w,ht/b.h,.05);w=b.w*k;ht=b.h*k;}
  w=Math.max(tiny?1:8,Math.round(w));ht=Math.max(tiny?1:8,Math.round(ht));
  if(e.type==='text'){
    Object.assign(e,o);
    if(lock){const k=w/b.w;e.size=clamp(Math.round(o.size*k*2)/2,8,120);if(o.wrap){if(e.rot%180)e.h=Math.round(o.h*k);else e.w=Math.round(o.w*k);}}
    else{e.wrap=true;if(e.rot%180)e.h=Math.max(ht,Math.ceil(e.size)+2);else e.w=Math.max(w,Math.ceil(e.size)+2);}
    fitText(e);w=e.w;ht=e.h;
  }else if(e.type==='screw'){Object.assign(e,o);scaleEl(e,o,w/b.w);const r=resolve(e,ctxNow());w=r.w;ht=r.h;}
  else{e.w=w;e.h=ht;}
  e.x=W?b.x+b.w-w:b.x;e.y=N?b.y+b.h-ht:b.y;
}
const endDrag=()=>{if(!drag)return;const live=drag.live;if(live&&drag.mode==='move'&&!drag.dx)for(const e of doc.els)if(drag.pins.has(e.id))e.cx=drag.pins.get(e.id);drag=null;guides=[];marq=null;document.body.classList.remove('dragging');if(live){commit();panel();}refresh();overlay();};
stage.addEventListener('pointerup',endDrag);stage.addEventListener('pointercancel',endDrag);
stage.addEventListener('dblclick',ev=>{const e=hit(at(ev));if(!e)return;if(outer(e))inside=outer(e);else if(!('text' in e))return;sel=new Set([e.id]);panel();overlay();if('text' in e)focusText(true);});
const focusText=all=>{const t=$('#props [data-k=text]');t?.focus();if(all)t?.select();};
stage.addEventListener('wheel',ev=>{if(ev.ctrlKey){ev.preventDefault();setZoom(zoom*(ev.deltaY<0?1.12:1/1.12));}else if(!ev.shiftKey&&stage.scrollWidth>stage.clientWidth&&ev.deltaY){stage.scrollLeft+=ev.deltaY;}},{passive:false});
const setZoom=z=>{fit=false;zoom=clamp(z,.35,10);refresh();};
$('#zin').onclick=()=>setZoom(zoom*1.25);$('#zout').onclick=()=>setZoom(zoom/1.25);$('#zfit').onclick=()=>{fit=true;refresh();};
$('#pixel').onclick=()=>{pixel=!pixel;$('#pixel').setAttribute('aria-pressed',pixel);refresh();};
new ResizeObserver(refresh).observe(stage);

/* ===== 编辑动作 ===== */
function add(els,focus=true){els=[].concat(els);for(const e of els)if(e.type==='text'&&e.w==null)fitText(e);doc.els.push(...els);sel=new Set(els.map(e=>e.id));commit();panel();refresh();if(focus)stage.focus({preventScroll:true});}
const nextX=()=>{const v=layout(doc,ctxNow()).view;return v.length?Math.min(MAX_LEN-80,Math.max(...v.map(e=>e.x+e.w))+10):12;};
const lastFont=()=>[...doc.els].reverse().find(e=>e.type==='text')||{font:'ChillRound',bold:true};
function addText(text,o={}){const f=lastFont(),e=T(text,{x:nextX(),size:38,font:f.font,bold:f.bold,...o});fitText(e);e.y=(HEAD-e.h)>>1;add(e);}
const adders={
  text(){addText('写点什么');focusText(true);},
  qr(){add(Q('https://',{x:nextX()}));focusText();},
  bar(){add(B('12345678',{x:nextX()}));focusText();},
  line(){add(R({x:nextX(),y:12,w:3,h:72,fill:true,radius:2}));},
  rect(){frameUp(R({radius:10,stroke:3}));},
  img(){pickFile('image/png,image/jpeg,image/webp,image/bmp,image/svg+xml',addImage);},
};
$$('[data-add]').forEach(b=>b.title='添加'+b.textContent.trim());
$$('[data-add]').forEach(b=>b.onclick=()=>{closePrint();adders[b.dataset.add]();});
/* 给选中的内容（没选就给全部内容）套一个框，放在最底层 */
function frameUp(f){
  unpin(sel.size?picked():doc.els);draw();
  const s=shown().length?shown():view.filter(e=>e.type!=='deco'||DECO[e.kind].group!=='frame');
  if(!s.length){f.x=12;f.y=4;f.h=88;f.w=200;return add(f);}
  let b=bounds(s);const room=({scallop:62,stamp:66,burst:56,bubble:62,double:68,classic:70,film:58,beads:70})[f.kind]||74,k=Math.min(1,room/b.h),mid=f.kind==='bubble'?41:48;
  // 内容太高就等比缩小，再上下居中，免得压到框线
  for(const v of s){const e=doc.els.find(x=>x.id===v.id);if(k<1)scaleEl(e,{...e},k*.99);placeEl(e,v,b.x,b.y+b.h/2,b.x,mid,k);}
  b=bounds(s.map(v=>resolve(doc.els.find(x=>x.id===v.id),ctxNow())));
  const pad=({ribbon:44,tag:40,burst:48,ticket:26,pill:28,scallop:22,classic:22}[f.kind])||16;
  let x=b.x-pad;const shift=Math.max(0,6-x);if(shift){doc.els.forEach(e=>e.x+=shift);b.x+=shift;x+=shift;}
  f.x=x;f.w=b.w+(f.kind==='tag'?pad+16:pad*2);f.y=4;f.h=88;
  if(f.fill&&f.type==='deco'){const ids=new Set(s.map(e=>e.id));doc.els.forEach(e=>{if(ids.has(e.id)&&'tone' in e)e.tone='w';});}
  doc.els.unshift(f);sel=new Set([f.id]);commit();panel();refresh();
}
function pickFile(accept,cb){const i=$('#pick');i.accept=accept;i.value='';i.onchange=()=>i.files[0]&&cb(i.files[0]);i.click();}
async function addImage(f){
  const url=URL.createObjectURL(f);
  try{const im=new Image();im.src=url;await im.decode();
    const nw=im.naturalWidth||300,nh=im.naturalHeight||300,k=Math.min(1,384/nh,1600/nw)*(f.type.includes('svg')?Math.max(1,384/nh):1),c=canvas(Math.round(nw*k),Math.round(nh*k)),g=c.getContext('2d');
    g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.imageSmoothingQuality='high';g.drawImage(im,0,0,c.width,c.height);
    const src=c.toDataURL('image/png'),h=Math.min(HEAD,Math.round(MAX_LEN*nh/nw));await getImage(src).done;
    add({id:uid(),type:'img',x:nextX(),y:0,w:Math.max(1,Math.round(h*nw/nh)),h,src,dither:true,th:128,inv:false,rot:0});
  }catch{toast('这个文件打不开，请换成 PNG、JPG 或 WebP 图片');}finally{URL.revokeObjectURL(url);}
}
function remove(){if(!sel.size)return;doc.els=doc.els.filter(e=>!sel.has(e.id));sel.clear();tidyGroups();commit();panel();refresh();}
function duplicate(){const s=picked(),pins=unpin(s),c=cloneEls(s);for(const e of s)if(pins.has(e.id))e.cx=pins.get(e.id);c.forEach(e=>e.x+=16);if(c.length)add(c);}
function order(d){const s=picked();if(!s.length)return;const rest=doc.els.filter(e=>!sel.has(e.id));doc.els=d>0?[...rest,...s]:[...s,...rest];commit();refresh();}
function nudge(dx,dy){if(dx)unpin(picked());for(const e of picked()){e.x+=dx;e.y+=dy;}commitSoon();refresh();}
function align(how){
  const raw=picked();if(!raw.length)return;
  // 单个元素或一个组合：水平居中是个开关，之后改字、改长度、批量换行都保持在正中
  if(how==='c'&&units(raw).length===1){pinned(raw)?unpin(raw):pin(raw);commit();panel();refresh();return;}
  if(['l','c','r','gap-x'].includes(how))unpin(raw);
  const L=layout(doc,ctxNow()),us=units(L.view.filter(e=>sel.has(e.id))),byId=new Map(raw.map(e=>[e.id,e])),b=us.length>1?bounds(us):{x:0,y:0,w:L.len,h:HEAD};
  const move=(u,dx,dy)=>{for(const v of u.els){const e=byId.get(v.id);e.x+=dx;e.y+=dy;}};
  if(how==='gap-x'||how==='gap-y'){const [p,d]=how==='gap-x'?['x','w']:['y','h'];us.sort((a,c)=>a[p]-c[p]);
    const g=(b[d]-us.reduce((t,u)=>t+u[d],0))/(us.length-1);let at=b[p];for(const u of us){const n=Math.round(at)-u[p];move(u,p==='x'?n:0,p==='y'?n:0);at+=u[d]+g;}}
  else for(const u of us)move(u,...({l:()=>[b.x-u.x,0],c:()=>[Math.round(b.x+(b.w-u.w)/2)-u.x,0],r:()=>[b.x+b.w-u.w-u.x,0],t:()=>[0,b.y-u.y],m:()=>[0,Math.round(b.y+(b.h-u.h)/2)-u.y],b:()=>[0,b.y+b.h-u.h-u.y]})[how]());
  commit();refresh();
}
function fillHeight(){for(const e of picked())if(e.type==='text'){
  e.wrap=false;const n=e.text.split('\n').length;e.lh=n>1?Math.min(e.lh,1.15):1.1;e.size=Math.floor(HEAD/(n*e.lh)*2)/2;fitText(e);
  if(e.rot%180===0)e.y=(HEAD-e.h)>>1;}commit();panel();refresh();}
async function setFont(f){
  const t=picked().filter(e=>e.type==='text'),all=!t.length,list=all?doc.els.filter(e=>e.type==='text'):t;
  if(!list.length){addText('写点什么',{font:f,bold:false});return;}
  const p=needFonts(list.map(e=>({...e,font:f})));if(p)await p;
  for(const e of list){e.font=f;if(isBundled(f)&&!['ChillRound','WenKai','Fredoka','Caveat'].includes(f))e.bold=false;fitText(e);}
  commit();panel();refresh();if(all)toast(`已把全部文字换成${fontName(f)}`);
}

/* ===== 属性面板 ===== */
const show=(k,v)=>+v.toFixed(k==='size'?1:2);
const btns=(k,opts,v)=>`<div class="seg">${opts.map(([o,t,tip])=>`<button data-set="${k}" data-v="${o}" aria-pressed="${String(v)===String(o)}"${tip?` title="${tip}" aria-label="${tip}"`:''}>${t}</button>`).join('')}</div>`;
const numf=(label,k,v,o={})=>`<label class="fld">${label}<input type="number" data-k="${k}" data-u="${o.u||1}" value="${show(k,v/(o.u||1))}" step="${o.step||.125}"${o.min!=null?` min="${o.min}"`:''}${o.max!=null?` max="${o.max}"`:''}></label>`;
const check=(k,t,v)=>`<label class="line"><span>${t}</span><input type="checkbox" class="sw" data-k="${k}"${v?' checked':''}></label>`;
const slide=(label,k,v,a,b,o='')=>`<label class="sl">${label}<input type="range" data-k="${k}" min="${a}" max="${b}" value="${v}" ${o}></label>`;
const tokens=()=>`<div class="tok"><button data-tok="{日期}">今天</button><button data-tok="{日期+7}">7 天后</button><button data-tok="{时间}">时间</button><button data-tok="{序号:3}">序号</button>${table.cols.map(c=>`<button data-tok="{${esc(c)}}">${esc(c)}</button>`).join('')}</div>`;
const ALIGN={l:'align-left',c:'align-center-horizontal',r:'align-right',t:'align-top',m:'align-center-vertical',b:'align-bottom','gap-x':'split-horizontal','gap-y':'split-vertical'};
function panel(){
  const s=picked();let h='';
  if(!s.length){
    h=`<h2>标签纸</h2><div class="rolls">${ROLLS.map(([k,n,c])=>`<button data-roll="${k}" style="background:${c}" title="${n}" aria-label="${n}" aria-pressed="${document.body.dataset.roll===k}"></button>`).join('')}</div>
      <p class="hint">选成你装的纸卷颜色，只影响预览。</p>
      ${check('doc.auto','长度跟着内容走',doc.auto)}
      ${doc.auto?numf('右边留白 mm','doc.pad',doc.pad,{u:8,step:.5,min:0,max:20}):numf('标签长度 mm','doc.len',doc.len,{u:8,step:1,min:10,max:150})}
      ${slide('笔画粗细','doc.ink',260-doc.ink,40,220,'data-inv="260"')}
      <h3>顺手的操作</h3><div class="keys"><kbd>Ctrl V</kbd><span>粘贴图片或文字</span><kbd>方向键</kbd><span>移动 1 点，加 Shift 移动 1 mm</span><kbd>Shift 点击</kbd><span>选中多个</span><kbd>Ctrl G</kbd><span>组合，加 Shift 取消组合</span><kbd>双击组合</kbd><span>单独编辑里面的元素</span><kbd>Alt 拖动</kbd><span>拖出一个副本</span><kbd>Ctrl 拖动</kbd><span>不要吸附</span><kbd>Ctrl 滚轮</kbd><span>缩放</span></div>`;
  }else{
    const multi=s.length>1,e=s[0],n=units(s).length,one=n===1,al=(k,t,dis)=>`<button data-al="${k}" title="${t}" aria-label="${t}"${dis?' disabled':''}${one&&k==='c'?` aria-pressed="${pinned(s)}"`:''}>${ui(ALIGN[k])}</button>`;
    const alignRow=`<div class="seg">${al('l','左对齐')}${al('c',one?'在标签里保持水平居中':'水平居中')}${al('r','右对齐',one&&doc.auto)}${al('t','顶对齐')}${al('m','垂直居中')}${al('b','底对齐')}${n>2?al('gap-x','横向等距')+al('gap-y','纵向等距'):''}</div>`;
    const tone=v=>btns('tone',e.type==='text'?[['k','黑字'],['w','白字'],['inv','反白']]:[['k','黑色'],['w','白色']],v);
    if(multi)h=one?`<h2>组合</h2><p class="hint">${s.length} 个元素。拖四角可以整体缩放，双击某个元素可以单独编辑。</p>${alignRow}<button class="wide" data-act="ungroup" title="Ctrl+Shift+G">取消组合</button>`
      :`<h2>选中 ${n} 个</h2>${alignRow}<button class="wide" data-act="group" title="Ctrl+G">组合</button>`;
    else{
      h=`<h2>${{text:'文字',qr:'二维码',bar:'条形码',screw:'螺丝',rect:e.fill?'线条':'方框',img:'图片',icon:'图案',deco:e.type==='deco'?DECO[e.kind].name:''}[e.type]}</h2>${inside&&outer(e)===inside?'<p class="hint">正在单独编辑组合里的元素，按 Esc 选回整组。</p>':''}`;
      if(e.type==='screw')h+=screwPanel(e);
      if(e.type==='text')h+=`<textarea data-k="text" rows="2" aria-label="文字内容" spellcheck="false">${esc(e.text)}</textarea>${tokens()}
        <button class="fontbtn" data-act="fonts" title="打开字体架"><span style="font-family:'${esc(e.font.replace(/['"\\]/g,''))}'">${esc(fontName(e.font))}</span><small>换字体</small></button>
        <div class="pair">${numf('字号','size',e.size,{u:PT,step:.5,min:3,max:42})}<button class="wide" data-act="fill">${ui('arrows-out-line-vertical')}撑满</button></div>
        <div class="pair"><div class="seg"><button data-tog="bold" aria-pressed="${e.bold}" title="加粗" aria-label="加粗">${ui('text-b')}</button><button data-tog="italic" aria-pressed="${e.italic}" title="倾斜" aria-label="倾斜">${ui('text-italic')}</button></div>${btns('align',[['left',ui('text-align-left'),'文字靠左'],['center',ui('text-align-center'),'文字居中'],['right',ui('text-align-right'),'文字靠右']],e.align)}</div>
        ${tone(e.tone)}
        <div class="pair">${numf('行距','lh',e.lh,{step:.05,min:.6,max:3})}${numf('字距','ls',e.ls,{step:.5,min:-10,max:60})}</div>${check('wrap','固定宽度自动换行',e.wrap)}`;
      if(e.type==='qr')h+=`<textarea data-k="text" rows="3" aria-label="二维码内容" spellcheck="false">${esc(e.text)}</textarea>${tokens()}<h3>纠错能力</h3>${btns('ecc',[['L','低'],['M','中'],['Q','较高'],['H','高']],e.ecc)}<p class="hint" id="info"></p>`;
      if(e.type==='bar')h+=`<textarea data-k="text" rows="2" aria-label="条形码内容" spellcheck="false">${esc(e.text)}</textarea>${tokens()}${check('label','下方显示编号',e.label)}<p class="hint" id="info"></p>`;
      if(e.type==='rect')h+=`${check('fill','实心',e.fill)}<div class="pair">${e.fill?'':numf('线宽 点','stroke',e.stroke,{step:1,min:1,max:48})}${numf('圆角 mm','radius',e.radius,{u:8,step:.25,min:0,max:6})}</div>`;
      if(e.type==='img')h+=`${btns('dither',[['true','照片灰阶'],['false','纯黑白']],e.dither)}${slide('深浅','th',e.th,20,235)}${check('inv','黑白反转',e.inv)}`;
      if(e.type==='icon')h+=`<p class="hint">选中时点别的图案，会直接替换它。</p>${btns('line',[['false','实心'],['true','线条']],e.line)}${tone(e.tone)}`;
      if(e.type==='deco')h+=`${slide(DECO[e.kind].group==='fill'?'疏密':'粗细','t',e.t,1,10,'step=".5"')}${DECO[e.kind].solid?check('fill','实心',e.fill):''}`;
      h+=`<h3>位置和大小</h3>${alignRow}<div class="pair">${numf('X','x',e.x,{u:8})}${numf('Y','y',e.y,{u:8})}</div>`;
      if(e.type==='text'?e.wrap:e.type!=='screw')h+=`<div class="pair">${numf('宽','w',e.w,{u:8,min:.125})}${['text','qr','icon'].includes(e.type)?'':numf('高','h',e.h,{u:8,min:.125})}</div>`;
      if(e.type!=='rect')h+=btns('rot',[[0,'0°'],[90,'90°'],[180,'180°'],[270,'270°']],e.rot);
    }
    h+=`<div class="pair"><button class="wide" data-act="up">${ui('arrow-line-up')}置顶</button><button class="wide" data-act="down">${ui('arrow-line-down')}置底</button><button class="wide" data-act="dup">${ui('copy')}复制</button><button class="wide bad" data-act="del">${ui('trash')}删除</button></div>`;
  }
  $('#props').innerHTML=h;syncPanel();later('font',syncFonts,0);
}
function syncPanel(){
  const e=shown()[0];if(!e)return;
  const c=$('#props [data-al=c][aria-pressed]');if(c)c.setAttribute('aria-pressed',pinned(picked()));
  if(sel.size!==1)return;
  for(const i of $$('#props input[type=number]')){if(i===document.activeElement||i.dataset.k.includes('.')||i.dataset.k==='l')continue;const src=['x','y','w','h'].includes(i.dataset.k)?e:picked()[0];i.value=show(i.dataset.k,src[i.dataset.k]/+i.dataset.u);}
  const info=$('#info');if(info)info.textContent=e.type==='screw'?SCREW.info(e):layerOf(e,doc.ink).info||'';
  const spec=$('#props .spec');if(spec&&spec!==document.activeElement)spec.value=picked()[0].text;
}
/* ===== 螺丝 ===== */
function screwPanel(e){
  const bound=/\{/.test(e.text);let p=null;try{p=SCREW.parse(e.text,e);}catch{}
  const H=SCREW.HEADS,d=p?.d,sizes=[2,2.5,3,4,5,6,8];
  return (bound?'<p class="hint">类型和规格来自表格，每一行会画出对应的螺丝。</p>':`<div class="seg grid">${btns('head',Object.entries(H).map(([k,[n]])=>[k,n]),p?.head||e.head).replace('<div class="seg">','').replace(/<\/div>$/,'')}</div>
    ${btns('d',sizes.map(x=>[x,'M'+x]),d)}${p&&H[p.head][2]?`<label class="fld">长度 mm<input type="number" data-k="l" data-u="1" value="${p.l}" min="1" max="140" step="1"></label>`:''}
    ${p&&H[p.head][3]?btns('drive',Object.entries(SCREW.DRIVES).map(([k,[n]])=>[k,n]),p.drive):''}`)
    +`<label class="fld">规格<input class="spec" type="text" data-k="text" value="${esc(e.text)}" spellcheck="false"></label>${table.cols.length?`<div class="tok">${table.cols.map(c=>`<button data-tok="{${esc(c)}}">${esc(c)}</button>`).join('')}</div>`:''}
    <p class="hint" id="info"></p>${check('front','同时画出正面',e.front)}${btns('tone',[['k','黑色'],['w','白色']],e.tone)}`;
}
/* 改螺丝时，标签上写着同样规格和名称的文字一起改 */
function setScrew(e,patch){
  let old;try{old=SCREW.parse(e.text,e);}catch{old={head:e.head,drive:e.drive,d:3,l:8,stud:0};}
  const p={...old,...patch};if(SCREW.HEADS[p.head][2]&&p.l==null)p.l=8;if(patch.head){p.drive=['pan','tap'].includes(p.head)?'cross':'hex';if(p.head==='standoff'&&!p.stud)p.stud=6;}
  // 左边紧挨着的文字变长变短时，螺丝图跟着挪，间距不变
  const edge=()=>Math.max(-1e9,...doc.els.filter(t=>left.has(t.id)).map(t=>{const r=resolve(t,ctxNow());return r.x+r.w;})),left=new Set(doc.els.filter(t=>{if(t.type!=='text'||t.rot)return false;const r=resolve(t,ctxNow());return r.x+r.w<=e.x+4;}).map(t=>t.id)),gap=e.x-edge();
  const swaps=[[SCREW.spec(old),SCREW.spec(p)]],H=SCREW.HEADS,V=SCREW.DRIVES,label=q=>H[q.head][0]+(H[q.head][3]?V[q.drive][0]:'');
  swaps.push([label(old),label(p)],[H[old.head][0],H[p.head][0]]);
  e.text=SCREW.spec(p);e.head=p.head;e.drive=p.drive;fitScrew(e);
  for(const t of doc.els)if(t.type==='text')for(const [a,b] of swaps){const n=t.text.replace(new RegExp(a.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\d.×+])'),()=>b);if(n!==t.text){t.text=n;fitText(t);if(a!==swaps[0][0])break;}}
  if(gap<=28&&!e.rot)e.x=Math.round(edge()+gap);
}
function setProp(k,v){
  const e=picked()[0];if(!e)return;const before=e.rot;
  if(e.type==='screw'){if(['head','drive','d','l'].includes(k)){setScrew(e,{[k]:k==='d'||k==='l'?+v:v});return;}if(k==='text'||k==='front'){e[k]=v;fitScrew(e);return;}}
  if(k==='x'||k==='y'){if(k==='x'&&e.cx){unpin([e]);view=layout(doc,ctxNow()).view;}e[k]+=Math.round(v)-shown()[0][k];return;}
  if((k==='w'||k==='h')&&e.type!=='text'){v=clamp(Math.round(v),1,1200);
    if(e.type==='qr'||e.type==='icon')e.w=e.h=Math.max(v,8);else if(e.type==='img'){const r=e.w/e.h;e[k]=v;k==='w'?e.h=Math.max(1,Math.round(v/r)):e.w=Math.max(1,Math.round(v*r));}else e[k]=v;return;}
  if(k==='rot'){e.rot=v;const cx=e.x+e.w/2,cy=e.y+e.h/2;if((v-before)%180)[e.w,e.h]=[e.h,e.w];
    if(e.type==='text')fitText(e);else if(e.type==='screw')fitScrew(e);e.x=Math.max(0,Math.round(cx-e.w/2));e.y=Math.round(cy-e.h/2);return;}
  if(k==='w')e[e.rot%180?'h':'w']=Math.max(Math.round(v),Math.ceil(e.size)+2);else e[k]=v;
  if(e.type==='text')fitText(e);
}
$('#props').addEventListener('input',ev=>{
  const i=ev.target,k=i.dataset.k;if(!k)return;
  let v=i.type==='checkbox'?i.checked:i.value;
  if(i.type==='number'){if(i.value===''||!Number.isFinite(+i.value))return;v=+i.value;if(i.min!=='')v=Math.max(v,+i.min);if(i.max!=='')v=Math.min(v,+i.max);v*=+i.dataset.u;}
  if(i.type==='range')v=i.dataset.inv?i.dataset.inv-i.value:+i.value;
  if(k.startsWith('doc.')){const p=k.slice(4);if(p==='auto'&&!v)doc.len=len;doc[p]=typeof v==='number'?Math.round(v):v;}else setProp(k,v);
  if(i.type==='checkbox')panel();
  commitSoon();refresh();
});
$('#props').addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b)return;const d=b.dataset,e=picked()[0];
  if(d.roll)return setRoll(d.roll);
  if(d.al)return align(d.al);
  if(d.set){setProp(d.set,d.set==='rot'?+d.v:d.set==='dither'||d.set==='line'?d.v==='true':d.v);commit();panel();refresh();return;}
  if(d.tog){setProp(d.tog,!e[d.tog]);commit();panel();refresh();return;}
  if(d.tok){const t=$('#props [data-k=text]');t.focus();t.setRangeText(d.tok,t.selectionStart,t.selectionEnd,'end');t.dispatchEvent(new Event('input',{bubbles:true}));return;}
  ({fill:fillHeight,up:()=>order(1),down:()=>order(-1),dup:duplicate,del:remove,group:makeGroup,ungroup:breakGroup,fonts:()=>openTab('font'),icons:()=>openTab('icon')})[d.act]?.();
});
function setRoll(k){document.body.dataset.roll=k;store.set('roll',k);panel();}

/* ===== 素材架 ===== */
const library=()=>store.get('library',[]);
let goodsRun=0;
function openTab(t){tab=t;group='';if(t!=='icon'&&t!=='preset'){query='';$('#q').value='';}fold(false);goods();}
function fold(on){document.body.classList.toggle('folded',on);$('#fold').setAttribute('aria-expanded',!on);}
$('#fold').onclick=()=>fold(!document.body.classList.contains('folded'));
$('#tabs').addEventListener('click',ev=>{const t=ev.target.dataset?.tab;if(t)openTab(t);});
$('#q').oninput=ev=>{query=ev.target.value.trim().toLowerCase();if(tab!=='icon'){tab='icon';group='';}later('q',goods,90);};
function chips(list,first='全部'){$('#chips').innerHTML=list.length?[['',first],...list.map(g=>[g,g])].map(([v,n])=>`<button data-g="${esc(v)}" aria-pressed="${group===v}">${esc(n)}</button>`).join(''):'';}
$('#chips').onclick=ev=>{const g=ev.target.dataset?.g;if(g==null)return;if(g==='*')return localFonts();group=g;goods();$('#goods').scrollTop=0;};

const STK=.516;
function sticker(d,onclick){
  const b=document.createElement('button');b.className='stk';b.title=d.name;b.setAttribute('aria-label',d.name);
  const t=parseTable(d.data),l=layout(d,{now:Date.now(),seq:1,row:t.rows[0]}),c=document.createElement('canvas');
  paintSmooth(c,d,l.view,l.len,STK*Math.max(2,devicePixelRatio));c.style.width=l.len*STK+'px';c.style.height=HEAD*STK+'px';b.style.width=l.len*STK+'px';b.append(c);b.onclick=onclick;return b;
}
async function goods(){
  const run=++goodsRun,box=$('#goods');$$('#tabs [role=tab]').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===tab));
  $('#batch').hidden=tab!=='batch';$('#goods').hidden=tab==='batch';$('#chips').hidden=tab==='batch';$('#find').hidden=tab==='batch';
  if(tab==='batch'){showBatch();if(!doc.data)$('#raw').focus();return;}
  box.className={preset:'wall',mine:'wall',icon:'tiles',deco:'frames',font:'types'}[tab];
  if(tab==='preset'){chips(Object.keys(PRESETS));box.innerHTML='';
    for(const [g,list] of Object.entries(PRESETS)){if(group&&g!==group)continue;
      for(const make of list){const d=await ready(make);if(run!==goodsRun)return;box.append(sticker(d,async()=>{keepWork();load(await ready(make));if(doc.data){openTab('batch');toast('把表格换成你自己的清单，每一行打一张');}}));}}
  }else if(tab==='icon'){chips(['螺丝',...Object.keys(ICON_GROUPS)]);let h='';
    for(const [k,[zh]] of Object.entries(SCREW.HEADS))if(query?('螺丝 '+zh).includes(query):!group||group==='螺丝')h+=`<button data-screw="${k}" title="${zh}" aria-label="螺丝 ${zh}"></button>`;
    for(const [g,list] of Object.entries(ICON_GROUPS)){if(group&&g!==group&&!query)continue;for(const [k,zh] of list)if(!query||zh.toLowerCase().includes(query)||k.includes(query)||g.includes(query))h+=`<button data-icon="${k}" title="${esc(zh.split(' ')[0])}" aria-label="${esc(zh)}"><svg viewBox="12 12 232 232"><path d="${ICONS[k]}"/></svg></button>`;}
    box.innerHTML=h||`<p class="empty">没有找到“${esc(query)}”。换个说法试试，比如“鱼”“猫”“电池”，也可以把自己的图片直接拖进来。</p>`;
    $$('#goods [data-screw]').forEach(b=>{const e=N({nut:'M3',washer:'M3',standoff:'M3×6+4'}[b.dataset.screw]||'M3×8',b.dataset.screw,{front:['nut','washer'].includes(b.dataset.screw)});fitScrew(e);const c=canvas(108,108),g=c.getContext('2d'),k=100/Math.max(e.w,e.h);c.style.width='42px';g.translate(54-e.w*k/2,54-e.h*k/2);g.scale(k,k);g.fillStyle='#1b2140';SCREW.draw(g,e,e.w,e.h);b.append(c);});
  }else if(tab==='deco'){const G={frame:'边框',line:'分隔线',fill:'底纹'};chips(Object.values(G));box.innerHTML='';
    for(const [k,d] of Object.entries(DECO)){if(group&&G[d.group]!==group)continue;
      for(const solid of d.solid?[false,true]:[false]){const b=document.createElement('button');b.title=d.name+(solid?'（实心）':'');b.setAttribute('aria-label',b.title);b.dataset.deco=k;if(solid)b.dataset.solid=1;
        const w=118,h=d.group==='line'?22:58,c=canvas(w*2,h*2),g=c.getContext('2d');c.style.width=w+'px';c.style.height=h+'px';g.scale(2,2);g.fillStyle=g.strokeStyle=INK;d.draw(g,w,h,d.group==='fill'?2.4:2.2,solid);b.append(c);box.append(b);}}
  }else if(tab==='font'){
    chips([...new Set(BUNDLED.map(b=>b[2])),'本机字体']);$('#chips').insertAdjacentHTML('beforeend','<button data-g="*">读取本机全部字体</button>');
    const list=[...BUNDLED,...(group&&group!=='本机字体'?[]:sysFonts().map(f=>[...f,'本机字体']))];
    box.innerHTML=list.filter(f=>!group||f[2]===group).map(([f,n,g])=>`<button data-font="${esc(f)}" data-kind="${g}"><b style="font-family:'${esc(f.replace(/['"\\]/g,''))}'"></b><small>${esc(n)}</small></button>`).join('');syncFonts();
  }else{
    chips([]);box.innerHTML='';const lib=library();
    if(!lib.length)box.innerHTML='<p class="empty">做好的标签按 Ctrl+S 就会存到这里，下次点一下直接用。</p>';
    for(const raw of lib){let d;try{d=cleanDoc(raw);}catch{continue;}const p=needFonts(layout(d,{now:Date.now(),seq:1,row:parseTable(d.data).rows[0]}).view);if(p){await p;if(run!==goodsRun)return;}
      const w=document.createElement('div');w.className='mine';w.append(sticker(d,()=>{keepWork();load(cleanDoc(raw));}));w.insertAdjacentHTML('beforeend',`<p>${esc(d.name)}<button class="x">删除</button></p>`);
      w.querySelector('.x').onclick=()=>{store.set('library',library().filter(x=>x.id!==d.id));goods();toast(`已删除“${d.name}”`);};box.append(w);}
    $('#chips').innerHTML=`<button id="imp">导入文件</button>${lib.length?'<button id="exp">全部导出备份</button>':''}`;
    $('#imp').onclick=importFile;if(lib.length)$('#exp').onclick=()=>download(new Blob([JSON.stringify({app:'mijia-label',labels:library()},null,1)],{type:'application/json'}),'我的标签.json');
  }
}
$('#goods').addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b)return;const {icon,deco,font,solid,screw}=b.dataset,s=picked();
  if(icon||deco||font||screw)closePrint();
  if(screw){if(s.length===1&&s[0].type==='screw'){setScrew(s[0],{head:screw});commit();panel();refresh();}else{const e=N(SCREW.HEADS[screw][2]?screw==='standoff'?'M3×10+6':'M3×8':'M3',screw,{x:nextX()});fitScrew(e);e.y=(HEAD-e.h)>>1;add(e,false);}}
  if(icon){if(s.length===1&&s[0].type==='icon'){s[0].name=icon;commit();refresh();}else add(I(icon,72,{x:nextX()}),false);}
  if(deco){const D0=DECO[deco];
    if(s.length===1&&s[0].type==='deco'&&DECO[s[0].kind].group===D0.group){s[0].kind=deco;s[0].fill=!!solid;commit();panel();refresh();}
    else if(D0.group==='frame')frameUp(D(deco,{fill:!!solid}));
    else add(D(deco,{x:nextX(),y:Math.round((HEAD-D0.h)/2)}),false);}
  if(font)setFont(font);
});
/* 样张用选中文字的第一行；没选文字时用默认样张 */
function syncFonts(){
  if(tab!=='font'||!doc)return;const e=shown().find(e=>e.type==='text'),s=(e?e.text.split('\n').map(t=>t.trim()).find(Boolean)||'':'').slice(0,9);
  for(const b of $$('#goods [data-font]')){const {font,kind}=b.dataset,t=s||(kind==='数字英文'||font==='PressStart'?'Hello 2026':'好好生活 26'),n=b.firstElementChild;if(n.textContent!==t)n.textContent=t;b.setAttribute('aria-pressed',e?.font===font);}
}
let sysCache=null;
function sysFonts(){return sysCache??=SYSTEM.filter(([f])=>['monospace','serif'].some(b=>{const w=x=>{mctx.font=`40px ${x}`;mctx.letterSpacing='0px';return mctx.measureText('mWi国1繁').width;};return w(`"${f}",${b}`)!==w(b);}));}
async function localFonts(){
  try{const seen=new Set(SYSTEM.map(f=>f[0])),all=await queryLocalFonts();sysCache=[...sysFonts(),...[...new Set(all.map(f=>f.family))].filter(f=>!seen.has(f)).sort((a,b)=>a.localeCompare(b,'zh')).map(f=>[f,f])];group='本机字体';goods();toast(`读到 ${sysCache.length} 种本机字体`);}
  catch{toast('没有拿到读取字体的权限');}
}

/* ===== 批量打印 ===== */
function showBatch(){
  if(tab!=='batch')return;if(document.activeElement!==$('#raw'))$('#raw').value=doc.data;
  $('#cols').innerHTML=table.cols.length?`点一下放进标签：${table.cols.map(c=>`<button data-col="${esc(c)}">${esc(c)}</button>`).join('')}`:'粘贴后，这里会出现列名，点一下就能放进标签。';
  $('#rows').innerHTML=table.rows.length?`<table><thead><tr><th></th>${table.cols.map(c=>`<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${table.rows.slice(0,500).map((r,i)=>`<tr data-r="${i}" class="${i===row?'on':''}"><td>${i+1}</td>${table.cols.map(c=>`<td>${esc(r[c])}</td>`).join('')}</tr>`).join('')}</tbody></table>`:'';
}
$('#raw').oninput=ev=>{doc.data=ev.target.value;readTable();showBatch();commitSoon();refresh();panel();};
$('#rows').onclick=ev=>{const r=ev.target.closest('[data-r]');if(r)go(+r.dataset.r);};
$('#cols').onclick=ev=>{const c=ev.target.dataset?.col;if(!c)return;closePrint();const e=picked()[0];
  if(sel.size===1&&'text' in e){setProp('text',e.text==='写点什么'?`{${c}}`:e.text+`{${c}}`);commit();panel();refresh();}else addText(`{${c}}`);};
function go(i){row=clamp(i,0,table.rows.length-1);showBatch();document.querySelector('#rows tr.on')?.scrollIntoView({block:'nearest'});refresh();}
$('#prev').onclick=()=>go(row-1);$('#next').onclick=()=>go(row+1);

/* ===== 保存、导入导出 ===== */
function save(quiet){commit();const l=library(),i=l.findIndex(x=>x.id===doc.id);if(i>=0)l[i]=doc;else l.unshift(doc);if(!store.set('library',l))return false;if(tab==='mine')goods();if(!quiet)toast(`“${doc.name}”已存到我的标签`);return true;}
/* 离开当前标签前，存过又改过的内容自动存回，避免丢失 */
function keepWork(){commit();const old=library().find(x=>x.id===doc.id);if(old&&JSON.stringify(old)!==JSON.stringify(doc))save(true);}
$('#new').onclick=()=>{keepWork();const had=doc.els.length;load(newDoc());if(had)toast('换了一张空白标签，按 Ctrl+Z 可以回去');};
$('#save').onclick=()=>save();
$('#name').oninput=ev=>{doc.name=ev.target.value||'未命名标签';commitSoon();};
$('#undo').onclick=()=>travel(-1);$('#redo').onclick=()=>travel(1);
function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name.replace(/[\\/:*?"<>|]/g,'_');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);}
const importFile=()=>pickFile('.json,application/json',async f=>{try{const o=JSON.parse(await f.text()),a=(Array.isArray(o.labels)?o.labels:[o]).map(cleanDoc),ids=new Set(a.map(x=>x.id));if(store.set('library',[...a,...library().filter(x=>!ids.has(x.id))])){goods();toast(`导入了 ${a.length} 个标签`);}}catch{toast('导入失败：这不是标签铺导出的文件');}});
const assetsReady=async()=>{await Promise.all(doc.els.filter(e=>e.type==='img').map(e=>getImage(e.src).done));const v=table.rows.length&&usesTable()?table.rows.map(r=>layout(doc,ctxNow({row:r})).view).flat():layout(doc,ctxNow()).view;const p=needFonts(v);if(p){await p;refit();}};
$('#png').onclick=async()=>{await assetsReady();draw();const c=document.createElement('canvas');paintDots(c,mono,len,4,true);c.toBlob(b=>{download(b,doc.name+'.png');toast('已导出 PNG 图片');});};

/* ===== 键盘与剪贴板 ===== */
const typing=()=>/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)&&!['checkbox','range','radio'].includes(document.activeElement.type);
addEventListener('keydown',ev=>{
  const k=ev.key.toLowerCase(),c=ev.ctrlKey||ev.metaKey;
  if(c&&k==='s'){ev.preventDefault();save();return;}
  if(c&&k==='p'){ev.preventDefault();if(!ev.repeat)printKey();return;}
  if(k==='escape'&&panelOpen()){closePrint();return;}
  if(typing()){if(k==='escape')stage.focus();return;}
  if(c&&k==='z'){ev.preventDefault();return travel(ev.shiftKey?1:-1);}
  if(c&&k==='y'){ev.preventDefault();return travel(1);}
  if(c&&k==='d'){ev.preventDefault();return duplicate();}
  if(c&&k==='g'){ev.preventDefault();return ev.shiftKey?breakGroup():makeGroup();}
  if(c&&k==='a'){ev.preventDefault();sel=new Set(doc.els.map(e=>e.id));panel();overlay();return;}
  if(c||ev.altKey||panelOpen())return;
  if(k==='delete'||k==='backspace'){ev.preventDefault();return remove();}
  if(k==='escape'){if(inside){sel=new Set(doc.els.filter(e=>outer(e)===inside).map(e=>e.id));inside=null;}else sel.clear();panel();overlay();return;}
  const s=ev.shiftKey?8:1,m={arrowleft:[-s,0],arrowright:[s,0],arrowup:[0,-s],arrowdown:[0,s]}[k];
  if(m&&sel.size&&[stage,document.body].includes(document.activeElement)){ev.preventDefault();nudge(...m);}
});
const MARK='mijia-label-elements:';
for(const t of ['copy','cut'])addEventListener(t,ev=>{if(typing()||!sel.size||panelOpen())return;ev.preventDefault();ev.clipboardData.setData('text/plain',MARK+JSON.stringify(picked().map(e=>{const v=view.find(x=>x.id===e.id);return e.cx?{...e,x:e.x+v.x-resolve(e,ctxNow()).x,cx:undefined}:e;})));if(t==='cut')remove();});
addEventListener('paste',ev=>{
  if(typing()||panelOpen())return;const f=[...ev.clipboardData.files].find(f=>f.type.startsWith('image/')),t=ev.clipboardData.getData('text/plain');ev.preventDefault();
  if(f)return addImage(f);
  if(t.startsWith(MARK)){try{const a=cloneEls(cleanDoc({els:JSON.parse(t.slice(MARK.length))}).els);a.forEach(e=>{e.x+=16;});if(a.length)add(a);}catch{}return;}
  if(t.trim())addText(t.trim().slice(0,400));
});
addEventListener('dragover',ev=>ev.preventDefault());
addEventListener('drop',ev=>{ev.preventDefault();const f=[...ev.dataTransfer.files].find(f=>f.type.startsWith('image/'));if(f)addImage(f);});

/* ===== 打印机连接 ===== 桌面版：启动就找记住的那台，断开后继续等它回来 */
let link='off',known='',autoOn=true,found=[],linkErr='',printing=false,looping=false;
/* 打印机广播的名字是 xiaomi.printer 一类的型号代码，换成看得懂的 */
const nice=n=>!n||/printer|mjbqdyj/i.test(n)?'米家标签打印机':n;
const setLink=(s,err='')=>{link=s;linkErr=err;showLink();};
printer.onchange=()=>later('link',showLink,30);
printer.onlost=()=>{setLink('off');if(autoOn)seek();};
function showLink(){
  const on=printer.on,f=on&&printer.fault(),st=f?'bad':on?(printing||printer.busy?'busy':'on'):link==='seek'?'seek':linkErr?'bad':'off';
  const text=f||(on?(printing||printer.busy?'正在打印':printer.low?'已连接，电量低':'已连接'):link==='seek'?(known?'等打印机开机…':'正在找打印机…'):'连接打印机');
  for(const n of ['#link','#machine'])$(n).dataset.state=st;$('#link span').textContent=text;
  if(!panelOpen())return;
  const who=nice(known||printer.dev?.name),acts=[];let note='';
  if(on){note=f?'处理好后就能继续打印':window.desk?'已记住，以后打开程序会自动连接':'可以打印了';acts.push(['off','断开']);if(window.desk)acts.push(['pick','换一台']);}
  else if(link==='seek'){note=known?'按一下打印机的电源键，亮灯后会自动连上':'把打印机开机并放近一点，找到后自动连接';if(window.desk)acts.push(['pick','手动选择']);}
  else if(link==='pick')note=found.length?'选一台要连接的打印机：':'正在搜索附近的设备…';
  else{note=linkErr||'还没有连接';acts.push(['on','连接']);if(window.desk)acts.push(['pick','手动选择']);}
  $('#dev').dataset.state=st;$('#dev').innerHTML=`<div class="who"><i class="led"></i>${esc(on||known?who:'打印机')}</div><p>${esc(note)}</p>${link==='pick'?found.map(d=>`<button type="button" class="found" data-dev="${esc(d.id)}">${esc(d.printer?nice(d.name):d.name)}${d.printer?found.filter(x=>x.printer).length>1?`（${esc(d.id.slice(-5))}）`:'':'（可能不是打印机）'}</button>`).join(''):''}<div class="act">${link==='pick'?'<button type="button" data-do="stop">取消</button>':acts.map(([k,t])=>`<button type="button" data-do="${k}">${t}</button>`).join('')}</div>`;
}
/* 反复扫描直到连上；每轮之间歇一会儿 */
async function seek(){
  if(!window.desk||looping||printer.on)return;looping=true;autoOn=true;let gap=1500;
  while(autoOn&&!printer.on){setLink('seek');const r=await desk.connect('auto').catch(e=>({ok:false,error:e.message}));
    if(r.ok){known=r.name||known;setLink('on');toast('打印机已连接');break;}
    if(r.found){linkErr=clean(r.error);gap=Math.min(gap*2,12000);}
    if(!autoOn)break;await sleep(gap);}
  looping=false;showLink();
}
const clean=t=>String(t).replace(/^.*?Error: /,'').replace(/^Uncaught.*?: /,'').trim();
async function choose(){autoOn=false;found=[];setLink('pick');const r=await desk.connect('pick');if(link!=='pick'&&!r.ok)return;if(r.ok){known=r.name;setLink('on');toast('已连接，并记住了这台打印机');}else setLink('off',r.found?clean(r.error):'');}
async function plugIn(){
  if(printer.on)return true;
  if(window.desk){seek();for(let i=0;i<120&&!printer.on;i++){if(stopAsked)throw Error('已取消');await sleep(300);}if(!printer.on)throw Error(linkErr||'没有找到打印机。请确认它已开机，并且手机上的米家没有连着它');return true;}
  setLink('seek');try{await printer.connect();known=printer.dev?.name||'';setLink('on');return true;}catch(e){setLink('off',/cancel|chooser/i.test(e.message)?'':e.message);throw e;}
}
window.desk?.onList(v=>{found=v.devices.sort((a,b)=>b.printer-a.printer).slice(0,8);if(link==='pick')showLink();});
$('#dev').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;const {dev,do:act}=b.dataset;
  if(dev)return desk.choose(dev);
  if(act==='off'){autoOn=false;printer.disconnect();setLink('off');}
  if(act==='on')window.desk?seek():plugIn().catch(e=>{if(!/cancel|chooser/i.test(e.message))toast(e.message);});
  if(act==='pick'){if(printer.on)printer.disconnect();choose();}
  if(act==='stop'){setLink('off');desk.cancel();}
});
const onLink=()=>{if(!window.desk&&!printer.on)return plugIn().catch(e=>{if(!/cancel|chooser/i.test(e.message))toast(e.message);});openPrint();};
$('#link').onclick=onLink;$('#machine').onclick=ev=>{if(!ev.target.closest('#knob'))onLink();};

/* ===== 打印面板 ===== */
let stopAsked=false,resume=null,openedAt=0,quick=false;
const panelOpen=()=>!$('#pform').hidden;
function plan(){
  const all=$('#prange input:checked')?.value!=='one',tb=usesTable()&&table.rows.length>0,copies=clamp(Math.round(+$('#copies').value)||1,1,99),first=Math.max(0,Math.round(+$('#seq').value)||0),now=Date.now(),out=[];
  if(tb)(all?table.rows:[table.rows[row]]).forEach((r,i)=>{for(let c=0;c<copies;c++)out.push({now,row:r,seq:first+i,i:all?i:row});});
  else for(let c=0;c<copies;c++)out.push({now,row:table.rows[row],seq:first+c,i:row});
  return out;
}
const say=(t,bad)=>{$('#pmsg').textContent=t;$('#pmsg').className=bad?'bad':'';};
function summary(){
  const pages=plan();let total=0;const issues=new Set();for(const p of pages.slice(0,500)){const q=layout(doc,p);total+=q.len;problems(q.view,q.len).forEach(x=>issues.add(x));}
  say(`共 ${pages.length} 张，用纸约 ${(total/DPMM/10).toFixed(1)} cm。${[...issues].slice(0,2).join('；')}`);$('#pgo').textContent='开始打印';
}
/* 只打开面板，绝不出纸；已经开着就闪一下打印机卡片 */
async function openPrint(){
  commit();if(panelOpen()){if(!calm)$('#dev').animate([{transform:'scale(1)'},{transform:'scale(1.035)'},{transform:'scale(1)'}],{duration:260});return;}
  if(!doc.els.length&&!printer.on&&!window.desk)return toast('标签还是空的，先挑一个预设，或者加点文字');
  openedAt=Date.now();$('#print').setAttribute('aria-expanded',true);$('#props').hidden=true;$('#pform').hidden=false;document.body.classList.add('printing');
  if(printing){showLink();overlay();return;}
  $('#prange').innerHTML=usesTable()&&table.rows.length?`<label><input type="radio" name="rg" value="all" checked>表格里全部 ${table.rows.length} 行，每行一张</label><label><input type="radio" name="rg" value="one">只打第 ${row+1} 行</label>`:'';
  $('#seqwrap').hidden=!uses(/\{\s*序号/);$('#copies').value=1;$('#seq').value=seqStart;$('#flip').checked=store.get('flip',false);$('#pause').checked=store.get('pause',false);
  $('#prog').hidden=true;$('#side').scrollTop=0;showLink();overlay();$('#pgo').disabled=!doc.els.length;
  if(doc.els.length){await assetsReady();draw();summary();$('#pgo').focus();}else say('标签还是空的，先挑一个预设，或者加点文字');
}
function closePrint(){if(printing||!panelOpen())return;$('#print').setAttribute('aria-expanded',false);$('#pform').hidden=true;$('#props').hidden=false;document.body.classList.remove('printing');if(link==='pick'){setLink('off');desk.cancel();}refresh();}
/* 右上角只开关设置，不出纸。Ctrl+P 先打开设置，再按一次才打印；间隔太短当作误触 */
function printKey(){if(!panelOpen())openPrint();else if(Date.now()-openedAt>600)$('#pgo').click();}
$('#print').onclick=()=>panelOpen()&&!printing?closePrint():openPrint();$('#pcancel').onclick=closePrint;
$('#pform').oninput=()=>{store.set('flip',$('#flip').checked);store.set('pause',$('#pause').checked);seqStart=Math.max(0,Math.round(+$('#seq').value)||0);if(doc.els.length)summary();};
$('#pform').onsubmit=ev=>{ev.preventDefault();};
$$('[data-step]').forEach(b=>b.onclick=()=>{$('#copies').value=clamp((+$('#copies').value||1)+ +b.dataset.step,1,99);$('#pform').oninput();});
$('#pstop').onclick=()=>{stopAsked=true;resume?.(false);say('打完当前这张就停下');};
$('#pgo').onclick=()=>{
  if(resume)return resume(true);
  if(!printing&&doc.els.length)run(plan(),{flip:$('#flip').checked,pause:$('#pause').checked});
};
/* 打印机上的圆钮：面板开着就按面板里的设置打；关着就只打画布上这一张，不弹面板 */
$('#knob').onclick=async()=>{
  if(printing||quick)return;
  if(!doc.els.length)return toast('标签还是空的，先挑一个预设，或者加点文字');
  if(panelOpen())return $('#pgo').click();
  quick=true;
  try{
    commit();const one=[{now:Date.now(),row:table.rows[row],seq:seqStart,i:row}];
    if(!printer.on){await openPrint();const r=$('#prange input[value=one]');if(r){r.checked=true;summary();}} // 要等打印机，打开面板好让人看到进度、能取消
    await run(one,{flip:store.get('flip',false),pause:false});
  }finally{quick=false;}
};
async function run(pages,{flip,pause}){
  if(printing)return;
  printing=true;stopAsked=false;let done=0,end=['',false];const job=JSON.parse(JSON.stringify(doc)),many=pages.length>1,bar=$('#prog'),back={row,seqStart},lockd=on=>{for(const n of ['#prange','#dev'])$(n).inert=on;$$('#pform .line,#pcancel').forEach(n=>n.inert=on);};
  lockd(true);$('#pgo').disabled=true;$('#pstop').hidden=false;
  try{
    if(!printer.on){say(window.desk?'正在找打印机，按一下它的电源键唤醒':'在弹出的列表里选名字带 printer 的设备');await plugIn();}
    bar.hidden=false;bar.max=pages.length;bar.value=0;showLink();await assetsReady();
    for(const p of pages){
      if(stopAsked)break;
      const l=layout(job,p),last=done===pages.length-1;say(many?`正在打印第 ${done+1} / ${pages.length} 张`:'正在打印');
      if(many){row=p.i??row;seqStart=p.seq;}draw();feedPaper(clamp(l.len/DPMM*45,900,4500));
      await printer.page(packRaster(compose(job,l.view,l.len),l.len,flip),l.len,!last&&!pause);
      done++;bar.value=done;
      if(!last&&pause&&!stopAsked){say(`第 ${done} 张打好了，裁下后继续`);$('#pgo').disabled=false;$('#pgo').textContent='打印下一张';$('#pgo').focus();
        await new Promise(r=>resume=r);resume=null;$('#pgo').disabled=true;}
    }
    end=[stopAsked?`已停止，打印了 ${done} 张`:`已打印 ${done} 张`,false];
  }catch(e){end=[/cancel|chooser/i.test(e.message)?'没有选择打印机':`${e.message.replace(/[.。\s]+$/,'')}。${done?`前 ${done} 张已打印。`:''}`,true];}
  finally{printing=false;resume=null;if(many)row=back.row;seqStart=uses(/\{\s*序号/)&&done?pages[done-1].seq+1:back.seqStart;lockd(false);$('#pgo').disabled=false;$('#pgo').textContent=done?'再打一次':'重试';$('#pstop').hidden=true;$('#seq').value=seqStart;showLink();refresh();}
  if(!panelOpen()){if(end[1])await openPrint();else toast(end[0]);} // 没开面板时：成功给个提示，出错才打开面板说明原因
  say(...end);
}
addEventListener('beforeunload',ev=>{commit();if(printing&&!window.desk)ev.preventDefault();});

/* ===== 启动 ===== */
document.body.dataset.roll=ROLLS.some(r=>r[0]===store.get('roll'))?store.get('roll'):'white';
let first;try{const d=store.get('draft',null);first=d&&cleanDoc(d);}catch{}
(async()=>{if(first?.els.length)load(first);else load(await ready(PRESETS.厨房[0]));goods();showLink();if(window.desk){known=(await desk.saved())?.name||'';seek();}})();
