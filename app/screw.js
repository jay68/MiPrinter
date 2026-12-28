'use strict';
/* 按实物大小（1 mm = 8 点）画螺丝。尺寸取自 ISO 4762 / 7380 / 10642 / 7045 / 4017 / 4032 / 7089 的常用规格，
   表里没有的直径按相邻规格插值。规格写在 text 里，所以批量打印时能用 {类型} {规格} 逐行换图。 */
const SCREW=(()=>{
  const D=[2,2.5,3,4,5,6,8,10,12];
  const tab=(...a)=>d=>{if(d<=D[0])return a[0]*d/D[0];const i=D.findIndex(x=>x>=d);if(i<0)return a.at(-1)*d/D.at(-1);return a[i-1]+(a[i]-a[i-1])*(d-D[i-1])/(D[i]-D[i-1]);};
  const capD=tab(3.8,4.5,5.5,7,8.5,10,13,16,18), btnD=tab(3.5,4.7,5.7,7.6,9.5,10.5,14,17.5,21), btnK=tab(1.1,1.4,1.65,2.2,2.75,3.3,4.4,5.5,6.6), flatD=tab(3.8,4.7,5.7,7.6,9.5,11.4,15.2,19,22.8), flatK=tab(1.2,1.5,1.86,2.48,3.1,3.72,4.96,6.2,7.44),
    panD=tab(4,5,5.6,8,9.5,12,16,20,24), panK=tab(1.6,2.1,2.4,3.1,3.7,4.6,6,7.5,9), hexS=tab(4,5,5.5,7,8,10,13,16,18), hexK=tab(1.4,1.7,2,2.8,3.5,4,5.3,6.4,7.5), nutM=tab(1.6,2,2.4,3.2,4.7,5.2,6.8,8.4,10.8), washD=tab(5,6,7,9,10,12,16,20,24), washH=tab(.4,.5,.5,.8,1,1.6,1.6,2,2.5),
    sockCap=tab(1.5,2,2.5,3,4,5,6,8,10), sockLow=tab(1.25,1.5,2,2.5,3,4,5,6,8), sockSet=tab(.9,1.3,1.5,2,2.5,3,4,5,6), pitch=tab(.4,.45,.5,.7,.8,1,1.25,1.5,1.75);
  /* 名称、识别用的关键词、要不要长度、有没有槽型 */
  const HEADS={cap:['杯头',/杯头|圆柱头/,1,1],button:['半圆头',/半圆头|圆头|蘑菇头/,1,1],flat:['沉头',/沉头|平头/,1,1],pan:['盘头',/盘头/,1,1],hex:['外六角',/外六角/,1,0],tap:['自攻',/自攻|木螺/,1,1],set:['机米',/机米|紧定|无头|顶丝/,1,1],nut:['螺母',/螺母|螺帽/,0,0],washer:['垫片',/垫片|垫圈|平垫/,0,0],standoff:['铜柱',/铜柱|隔离柱|六角柱/,1,0]};
  const DRIVES={hex:['内六角',/内六角/],cross:['十字',/十字/],torx:['梅花',/梅花|内六花/]};
  const COS=Math.cos(Math.PI/6), round=n=>+n.toFixed(2);
  function parse(text,e={}){
    const num='(\\d+(?:\\.\\d+)?)',tail=`(?:\\s*[x×*＊✕]\\s*${num})?(?:\\s*\\+\\s*${num})?`,m=new RegExp('(?:M|ST)\\s*'+num+tail,'i').exec(text)||new RegExp(num+tail,'i').exec(text);
    if(!m)throw Error('看不懂螺丝规格，请写成 M3×8 这样');
    const by=(set,d)=>Object.keys(set).find(k=>set[k][1].test(text))||d,head=by(HEADS,e.head||'cap'),d=+m[1],l=m[2]?+m[2]:null;
    if(d<.8||d>24)throw Error(`螺丝直径 ${d} mm 不在 0.8–24 范围内`);
    if(HEADS[head][2]&&l==null)throw Error(`${HEADS[head][0]}缺少长度，请写成 M${d}×8 这样`);
    if(l!=null&&(l<1||l>140))throw Error(`螺丝长度 ${l} mm 不在 1–140 范围内`);
    return {head,drive:by(DRIVES,e.drive||'hex'),d,l,stud:m[3]?+m[3]:0};
  }
  const spec=p=>`M${round(p.d)}`+(HEADS[p.head][2]?`×${round(p.l??8)}${p.head==='standoff'&&p.stud?'+'+round(p.stud):''}`:'');
  /* 各部分的毫米尺寸 */
  function measure(p,front=true){
    const {head,d,l,stud}=p,s=hexS(d),R={cap:capD(d),button:btnD(d),flat:flatD(d),pan:panD(d),tap:panD(d),hex:s/COS,set:d,nut:s/COS,washer:washD(d),standoff:s/COS}[head],k={cap:d,button:btnK(d),flat:flatK(d),pan:panK(d),tap:panK(d),hex:hexK(d),set:0,nut:nutM(d),washer:washH(d),standoff:0}[head];
    const len={nut:k,washer:k,flat:l,set:l,standoff:l+stud}[head]??k+l,gap=Math.max(1,d*.35);
    return {R,k,s,len,gap,w:(front?R+gap:0)+len,h:R};
  }
  function size(e){const p=parse(e.text,e),m=measure(p,e.front),fit=Math.min(1,HEAD/DPMM/m.h,150/m.w),k=fit*(e.k||1);return {p,m,fit,k,w:Math.max(4,Math.ceil(m.w*DPMM*k)),h:Math.max(4,Math.ceil(m.h*DPMM*k))};}
  const ngon=(g,x,y,r,n,a=0)=>{for(let i=0;i<n;i++){const t=a+i*2*Math.PI/n;g[i?'lineTo':'moveTo'](x+Math.cos(t)*r,y+Math.sin(t)*r);}g.closePath();};
  function drive(g,x,y,p){
    const s=p.head==='cap'?sockCap(p.d):p.head==='set'?sockSet(p.d):sockLow(p.d);
    if(p.drive==='cross'){const r=p.d*.62,a=p.d*.155;g.moveTo(x-a,y-r);for(const [u,v] of [[a,-r],[a,-a],[r,-a],[r,a],[a,a],[a,r],[-a,r],[-a,a],[-r,a],[-r,-a],[-a,-a]])g.lineTo(x+u,y+v);g.closePath();}
    else if(p.drive==='torx'){const r=s*.62;for(let i=0;i<=48;i++){const t=i/48*2*Math.PI,q=r*(.84+.16*Math.cos(6*t));g[i?'lineTo':'moveTo'](x+Math.cos(t)*q,y+Math.sin(t)*q);}g.closePath();}
    else ngon(g,x,y,s/2/COS,6,Math.PI/6);
  }
  function face(g,x,y,p,m){
    const hexy=['hex','nut','standoff'].includes(p.head),dot=r=>{g.moveTo(x+r,y);g.arc(x,y,r,0,2*Math.PI);};
    g.beginPath();hexy?ngon(g,x,y,m.R/2,6,Math.PI/6*3):dot(m.R/2);
    if(p.head==='hex'){dot(m.s*.44);dot(m.s*.44-Math.max(.22,m.s*.05));}else if(hexy||p.head==='washer')dot(p.head==='washer'?p.d*.54:p.d*.48);else drive(g,x,y,p);
    g.fill('evenodd');
  }
  /* 螺纹：一节节斜条，间距至少 5 个打印点，再细就糊了 */
  function thread(g,x0,x1,r,p,dot,shape){
    const step=Math.max(p,5*dot),gap=Math.max(step*.3,1.6*dot),lean=Math.min(step*.55,r*.7);
    g.save();g.beginPath();shape?shape():g.rect(x0,-r,x1-x0,2*r);g.clip();g.beginPath();
    for(let x=x0-lean;x<x1+lean;x+=step){g.moveTo(x+lean,-r);g.lineTo(x+lean+step-gap,-r);g.lineTo(x+step-gap,r);g.lineTo(x,r);g.closePath();}
    g.fill();g.beginPath();g.rect(x0,-r*.62,x1-x0,r*1.24);g.fill();g.restore();
  }
  const facets=(g,x,w,c,dot)=>{const q=Math.max(.16,1.4*dot);g.beginPath();g.roundRect(x,-c/2,w,c/4-q/2,[.2,.2,0,0]);g.rect(x,-c/4+q/2,w,c/2-q);g.roundRect(x,c/4+q/2,w,c/4-q/2,[0,0,.2,.2]);g.fill();};
  function draw(g,e,cw,ch){
    const {p,m,k}=size(e),S=DPMM*k,dot=1/S,r=p.d/2,R=m.R/2;
    g.save();g.translate((cw-m.w*S)/2,ch/2);g.scale(S,S);let x=0;
    if(e.front){face(g,R,0,p,m);x=m.R+m.gap;}
    const K=m.k,end=x+m.len,P=p.head==='tap'?pitch(p.d)*2.2:pitch(p.d);
    if(p.head==='nut')facets(g,x,K,m.R,dot);
    else if(p.head==='washer'){g.beginPath();g.rect(x,-R,K,2*R);g.fill();}
    else if(p.head==='standoff'){facets(g,x,p.l,m.R,dot);if(p.stud)thread(g,x+p.l,end,r,P,dot);}
    else if(p.head==='set'){const c=Math.min(r*.4,p.l*.2);thread(g,x,end,r,P,dot,()=>{g.moveTo(x+c,-r);g.lineTo(end-c,-r);g.lineTo(end,-r+c);g.lineTo(end,r-c);g.lineTo(end-c,r);g.lineTo(x+c,r);g.lineTo(x,r-c);g.lineTo(x,-r+c);g.closePath();});}
    else{
      g.beginPath();
      if(p.head==='cap')g.roundRect(x,-R,K,2*R,[K*.16,0,0,K*.16]);
      else if(p.head==='button'){g.moveTo(x+K,-R);g.bezierCurveTo(x+K*.3,-R*.98,x,-R*.62,x,-R*.42);g.lineTo(x,R*.42);g.bezierCurveTo(x,R*.62,x+K*.3,R*.98,x+K,R);g.closePath();}
      else if(p.head==='flat'){g.moveTo(x,-R);g.lineTo(x+K*.14,-R);g.lineTo(x+K,-r);g.lineTo(x+K,r);g.lineTo(x+K*.14,R);g.lineTo(x,R);g.closePath();}
      else if(p.head!=='hex')g.roundRect(x,-R,K,2*R,[K*.62,K*.12,K*.12,K*.62]);
      p.head==='hex'?facets(g,x,K,m.R,dot):g.fill();
      const tip=Math.min(p.d*1.3,(end-x-K)*.6),c=Math.min(r*.3,.4);
      thread(g,x+K,end,r,P,dot,()=>{const a=x+K;if(p.head==='tap'){g.moveTo(a,-r);g.lineTo(end-tip,-r);g.lineTo(end,0);g.lineTo(end-tip,r);g.lineTo(a,r);}else{g.moveTo(a,-r);g.lineTo(end-c,-r);g.lineTo(end,-r+c);g.lineTo(end,r-c);g.lineTo(end-c,r);g.lineTo(a,r);}g.closePath();});
    }
    g.restore();
  }
  function info(e){try{const {p,k,fit}=size(e),n=`${spec(p)} ${HEADS[p.head][0]}`;return Math.abs(k-1)<.005?`${n}，实物大小，可以拿螺丝比对`:fit<1&&(e.k||1)===1?`${n} 比纸还大，已缩小到 ${Math.round(k*100)}%`:`${n}，实物的 ${Math.round(k*100)}%`;}catch(x){return x.message;}}
  return {HEADS,DRIVES,parse,spec,size,draw,info};
})();
/* 规格变了尺寸就变：左边不动，上下以中线为准 */
function fitScrew(e){
  let s;try{s=SCREW.size(e);}catch{s={w:e.w||80,h:e.h||44};}
  const side=e.rot%180!==0,nw=side?s.h:s.w,nh=side?s.w:s.h;
  if(e.h!=null)e.y=Math.round(e.y+(e.h-nh)/2);
  e.w=nw;e.h=nh;
}
