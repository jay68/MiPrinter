'use strict';
/* 花边、分隔线和底纹：全部用路径画出，坐标单位是打印点。
   draw(g,w,h,t,fill)：t 是线宽，fill 为真时画实心版。调用方先设好 fillStyle / strokeStyle。 */
const DECO=(()=>{
  const TAU=Math.PI*2;
  /* 固定种子的随机数，手绘和纸屑每次画出来都一样 */
  const rand=s=>()=>{s=s*16807%2147483647;return s/2147483647;};
  const paint=(g,t,fill)=>{g.lineWidth=t;g.lineJoin='round';fill?g.fill():g.stroke();};
  const poly=(g,p)=>{g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();};
  const star=(g,x,y,R,r,n,rot=-Math.PI/2)=>{g.beginPath();for(let i=0;i<n*2;i++){const a=rot+i*Math.PI/n,k=i%2?r:R;g.lineTo(x+Math.cos(a)*k,y+Math.sin(a)*k);}g.closePath();};
  const heart=(g,x,y,s)=>{g.beginPath();g.moveTo(x,y+s*.9);g.bezierCurveTo(x-s*1.5,y-.05*s,x-s*.75,y-s*1.1,x,y-s*.35);g.bezierCurveTo(x+s*.75,y-s*1.1,x+s*1.5,y-.05*s,x,y+s*.9);g.closePath();};
  const inset=(t,fill)=>fill?0:t/2;
  /* 沿四边排半圆：dir=1 向外鼓（花边），-1 向内咬（邮票） */
  function bumps(g,w,h,o,size,dir){
    const nx=Math.max(2,Math.round((w-2*o)/size)),ny=Math.max(2,Math.round((h-2*o)/size)),dx=(w-2*o)/nx,dy=(h-2*o)/ny,cw=dir<0;
    g.beginPath();g.moveTo(o,o);
    for(let i=0;i<nx;i++)g.arc(o+dx*(i+.5),o,dx/2*(cw?.62:1),Math.PI,0,cw);
    for(let i=0;i<ny;i++)g.arc(w-o,o+dy*(i+.5),dy/2*(cw?.62:1),-Math.PI/2,Math.PI/2,cw);
    for(let i=0;i<nx;i++)g.arc(w-o-dx*(i+.5),h-o,dx/2*(cw?.62:1),0,Math.PI,cw);
    for(let i=0;i<ny;i++)g.arc(o,h-o-dy*(i+.5),dy/2*(cw?.62:1),Math.PI/2,-Math.PI/2,cw);
    g.closePath();
  }
  const F={
    round:['圆角框',(g,w,h,t,f)=>{const o=inset(t,f);g.beginPath();g.roundRect(o,o,w-2*o,h-2*o,Math.min(16,h*.24,w*.24));paint(g,t,f);},1],
    pill:['胶囊',(g,w,h,t,f)=>{const o=inset(t,f);g.beginPath();g.roundRect(o,o,w-2*o,h-2*o,Math.min(w,h)/2);paint(g,t,f);},1],
    ribbon:['缎带',(g,w,h,t,f)=>{const o=f?0:t*.9,c=Math.min(h*.32,w*.2);poly(g,[[o*1.6,o],[w-o*1.6,o],[w-c,h/2],[w-o*1.6,h-o],[o*1.6,h-o],[c,h/2]]);g.lineJoin='round';paint(g,t,f);},1],
    tag:['吊牌',(g,w,h,t,f)=>{const o=inset(t,f),c=h*.34,r=Math.max(3,h*.075);g.beginPath();g.moveTo(c,o);g.lineTo(w-o-6,o);g.quadraticCurveTo(w-o,o,w-o,o+6);g.lineTo(w-o,h-o-6);g.quadraticCurveTo(w-o,h-o,w-o-6,h-o);g.lineTo(c,h-o);g.lineTo(o,h*.68);g.lineTo(o,h*.32);g.closePath();
      if(f){g.moveTo(c*.8+r,h/2);g.arc(c*.8,h/2,r,0,TAU);g.fill('evenodd');}else{g.lineJoin='round';paint(g,t);g.beginPath();g.arc(c*.8,h/2,r,0,TAU);paint(g,t);}},1],
    ticket:['票券',(g,w,h,t,f)=>{const o=inset(t,f),r=h*.13,k=Math.min(8,h*.1);g.beginPath();g.moveTo(o+k,o);g.lineTo(w-o-k,o);g.quadraticCurveTo(w-o,o,w-o,o+k);g.arc(w-o,h/2,r,-Math.PI/2,Math.PI/2,true);g.lineTo(w-o,h-o-k);g.quadraticCurveTo(w-o,h-o,w-o-k,h-o);g.lineTo(o+k,h-o);g.quadraticCurveTo(o,h-o,o,h-o-k);g.arc(o,h/2,r,Math.PI/2,-Math.PI/2,true);g.lineTo(o,o+k);g.quadraticCurveTo(o,o,o+k,o);g.closePath();paint(g,t,f);},1],
    notch:['内凹角',(g,w,h,t,f)=>{const o=inset(t,f),r=Math.min(16,h*.18);g.beginPath();g.arc(o,o,r,Math.PI/2,0,true);g.arc(w-o,o,r,Math.PI,Math.PI/2,true);g.arc(w-o,h-o,r,-Math.PI/2,Math.PI,true);g.arc(o,h-o,r,0,-Math.PI/2,true);g.closePath();paint(g,t,f);},1],
    scallop:['花瓣边',(g,w,h,t,f)=>{const s=Math.max(9,h*.15);bumps(g,w,h,s/2+inset(t,f),s,1);paint(g,t,f);},1],
    stamp:['邮票',(g,w,h,t,f)=>{bumps(g,w,h,inset(t,f),Math.max(8,h*.13),-1);paint(g,Math.min(t,3),f);},1],
    bubble:['对话框',(g,w,h,t,f)=>{const o=inset(t,f),b=h*.84,r=Math.min(16,b*.3);g.beginPath();g.moveTo(o+r,o);g.arcTo(w-o,o,w-o,b,r);g.arcTo(w-o,b,o,b,r);g.lineTo(h*.52,b);g.lineTo(h*.24,h-o);g.lineTo(h*.28,b);g.arcTo(o,b,o,o,r);g.arcTo(o,o,w,o,r);g.closePath();g.lineJoin='round';paint(g,t,f);},1],
    burst:['爆炸贴',(g,w,h,t,f)=>{const o=inset(t,f)+1,n=Math.max(12,Math.round((w+h)/14));g.beginPath();for(let i=0;i<n*2;i++){const a=i*Math.PI/n,k=i%2?.84:1,c=Math.cos(a),s=Math.sin(a),e=(Math.abs(c)**2.6+Math.abs(s)**2.6)**(-1/2.6);g.lineTo(w/2+c*e*k*(w/2-o),h/2+s*e*(i%2?.8:1)*(h/2-o));}g.closePath();g.lineJoin='round';paint(g,t,f);},1],
    double:['双线框',(g,w,h,t)=>{g.lineWidth=t;g.strokeRect(t/2,t/2,w-t,h-t);const o=t+Math.max(2,t);g.lineWidth=Math.max(1,t/2);g.strokeRect(o+g.lineWidth/2,o+g.lineWidth/2,w-2*o-g.lineWidth,h-2*o-g.lineWidth);}],
    dash:['虚线框',(g,w,h,t)=>{g.lineWidth=t;g.lineCap='round';g.setLineDash([t*2.6,t*2.6]);g.beginPath();g.roundRect(t/2,t/2,w-t,h-t,Math.min(12,h*.18));g.stroke();}],
    beads:['圆点框',(g,w,h,t)=>{const d=t*1.6,nx=Math.round((w-d)/(d*2)),ny=Math.max(2,Math.round((h-d)/(d*2)));g.beginPath();const dot=(x,y)=>{g.moveTo(x+d/2,y);g.arc(x,y,d/2,0,TAU);};
      for(let i=0;i<=nx;i++){const x=d/2+(w-d)*i/nx;dot(x,d/2);dot(x,h-d/2);}for(let i=1;i<ny;i++){const y=d/2+(h-d)*i/ny;dot(d/2,y);dot(w-d/2,y);}g.fill();}],
    corner:['四角',(g,w,h,t)=>{const o=t/2,l=Math.min(h*.3,w*.3);g.lineWidth=t;g.lineCap='round';g.lineJoin='round';g.beginPath();for(const [x,y,a,b] of [[o,o,1,1],[w-o,o,-1,1],[w-o,h-o,-1,-1],[o,h-o,1,-1]]){g.moveTo(x+a*l,y);g.lineTo(x,y);g.lineTo(x,y+b*l);}g.stroke();}],
    classic:['复古花角',(g,w,h,t)=>{const r=Math.min(14,h*.17),o=t/2+1;g.lineWidth=Math.max(1.5,t*.7);g.beginPath();g.moveTo(o+r,o);g.lineTo(w-o-r,o);g.quadraticCurveTo(w-o-r,o+r,w-o,o+r);g.lineTo(w-o,h-o-r);g.quadraticCurveTo(w-o-r,h-o-r,w-o-r,h-o);g.lineTo(o+r,h-o);g.quadraticCurveTo(o+r,h-o-r,o,h-o-r);g.lineTo(o,o+r);g.quadraticCurveTo(o+r,o+r,o+r,o);g.closePath();g.stroke();
      g.beginPath();for(const [x,y] of [[o+r*.32,o+r*.32],[w-o-r*.32,o+r*.32],[w-o-r*.32,h-o-r*.32],[o+r*.32,h-o-r*.32]]){g.moveTo(x+r*.24,y);g.arc(x,y,r*.24,0,TAU);}g.fill();}],
    sketch:['手绘框',(g,w,h,t)=>{const q=rand(7),j=()=>(q()-.5)*h*.05,o=t+2;g.lineWidth=t*.8;g.lineCap='round';g.lineJoin='round';for(let k=0;k<2;k++){g.beginPath();g.moveTo(o+j(),o+j());for(const [ax,ay,bx,by] of [[o,o,w-o,o],[w-o,o,w-o,h-o],[w-o,h-o,o,h-o],[o,h-o,o,o]])g.bezierCurveTo(ax+(bx-ax)*.3+j(),ay+(by-ay)*.3+j(),ax+(bx-ax)*.7+j(),ay+(by-ay)*.7+j(),bx+j(),by+j());g.stroke();}}],
    film:['胶片',(g,w,h)=>{const b=h*.17,s=b*.5,n=Math.max(2,Math.round(w/(s*2.2)));g.beginPath();g.rect(0,0,w,b);g.rect(0,h-b,w,b);for(let i=0;i<n;i++){const x=(i+.5)*w/n-s/2;g.rect(x,(b-s)/2,s,s);g.rect(x,h-b+(b-s)/2,s,s);}g.fill('evenodd');}],
  };
  const repeat=(w,step,fn)=>{const n=Math.max(1,Math.floor(w/step));for(let i=0;i<n;i++)fn((i+.5)*w/n,i);};
  const L={
    'l-dash':['虚线',(g,w,h,t)=>{g.lineWidth=t;g.lineCap='round';g.setLineDash([t*2.4,t*2.6]);g.beginPath();g.moveTo(t/2,h/2);g.lineTo(w-t/2,h/2);g.stroke();}],
    'l-dot':['圆点',(g,w,h,t)=>{g.beginPath();repeat(w,t*3,x=>{g.moveTo(x+t*.8,h/2);g.arc(x,h/2,t*.8,0,TAU);});g.fill();}],
    'l-wave':['波浪线',(g,w,h,t)=>{const a=(h-t)/2,n=Math.max(1,Math.round(w/(h*1.7)));g.lineWidth=t;g.lineCap='round';g.beginPath();for(let x=t/2;x<=w-t/2;x+=1){const y=h/2-Math.sin((x-t/2)/(w-t)*n*TAU)*a;x===t/2?g.moveTo(x,y):g.lineTo(x,y);}g.stroke();}],
    'l-zig':['折线',(g,w,h,t)=>{const n=Math.max(1,Math.round(w/(h*.95)));g.lineWidth=t;g.lineJoin='round';g.lineCap='round';g.beginPath();for(let i=0;i<=n;i++){const x=t/2+(w-t)*i/n,y=i%2?t/2:h-t/2;i?g.lineTo(x,y):g.moveTo(x,y);}g.stroke();}],
    'l-star':['星星',(g,w,h)=>repeat(w,h*1.5,(x,i)=>{star(g,x,h/2,i%2?h*.3:h*.5,i%2?h*.13:h*.21,5);g.fill();})],
    'l-heart':['爱心',(g,w,h)=>repeat(w,h*1.5,(x,i)=>{heart(g,x,h/2,i%2?h*.3:h*.48);g.fill();})],
    'l-gem':['菱形分隔',(g,w,h,t)=>{const c=h*.45;g.fillRect(0,h/2-t/2,w/2-c*2,t);g.fillRect(w/2+c*2,h/2-t/2,w/2-c*2,t);poly(g,[[w/2-c,h/2],[w/2,h/2-c],[w/2+c,h/2],[w/2,h/2+c]]);g.fill();}],
    'l-vine':['藤蔓',(g,w,h,t)=>{const n=Math.max(1,Math.round(w/(h*2.2))),a=h*.2,y=x=>h/2-Math.sin(x/w*n*TAU)*a;g.lineWidth=Math.max(1.5,t*.6);g.beginPath();for(let x=0;x<=w;x+=2)x?g.lineTo(x,y(x)):g.moveTo(x,y(x));g.stroke();
      for(let i=0;i<n*2;i++){const x=(i+.5)*w/(n*2),s=i%2?1:-1;g.save();g.translate(x,y(x));g.rotate(s*.9);g.beginPath();g.ellipse(h*.2,0,h*.22,h*.1,0,0,TAU);g.fill();g.restore();}}],
    'l-cut':['裁剪线',(g,w,h,t)=>{const s=h*.5;g.lineWidth=t*.7;g.beginPath();for(const k of [-1,1]){g.moveTo(s*.62,h/2+k*s*.52);g.arc(s*.36,h/2+k*s*.52,s*.26,0,TAU);g.moveTo(s*.56,h/2+k*s*.36);g.lineTo(s*1.75,h/2-k*s*.3);}g.stroke();g.setLineDash([t*2.6,t*2.2]);g.beginPath();g.moveTo(s*2.2,h/2);g.lineTo(w,h/2);g.stroke();}],
  };
  const clip=(g,w,h)=>{g.beginPath();g.rect(0,0,w,h);g.clip();};
  const P={
    'p-stripe':['斜条纹',(g,w,h,t)=>{clip(g,w,h);const s=t*4;for(let x=-h;x<w;x+=s)poly(g,[[x,h],[x+h,0],[x+h+s/2,0],[x+s/2,h]]),g.fill();}],
    'p-dot':['波点',(g,w,h,t)=>{clip(g,w,h);const s=t*4.5;g.beginPath();for(let j=0,y=s/2;y<h+s;y+=s*.8,j++)for(let x=(j%2?s:s/2);x<w+s;x+=s){g.moveTo(x+t*1.05,y);g.arc(x,y,t*1.05,0,TAU);}g.fill();}],
    'p-check':['棋盘格',(g,w,h,t)=>{clip(g,w,h);const s=Math.max(4,Math.round(t*3.4));for(let j=0;j*s<h;j++)for(let i=j%2;i*s<w;i+=2)g.fillRect(i*s,j*s,s,s);}],
    'p-grid':['方格纸',(g,w,h,t)=>{clip(g,w,h);const s=Math.round(t*4.4),k=Math.max(1,Math.round(t/3));for(let x=0;x<=w;x+=s)g.fillRect(Math.min(x,w-k),0,k,h);for(let y=0;y<=h;y+=s)g.fillRect(0,Math.min(y,h-k),w,k);}],
    'p-sea':['青海波',(g,w,h,t)=>{clip(g,w,h);const r=t*5;g.lineWidth=Math.max(1.4,t*.55);for(let j=-1,y=0;y<h+r*2;y+=r/2,j++)for(let x=(j%2?r:0);x<w+r;x+=r*2){g.save();g.beginPath();g.arc(x,y+r/2,r,Math.PI,0);g.clip();g.globalCompositeOperation='destination-out';g.fillRect(x-r,y-r,r*2,r*2);g.globalCompositeOperation='source-over';for(const k of [.95,.62,.3]){g.beginPath();g.arc(x,y+r/2,r*k,Math.PI,0);g.stroke();}g.restore();}}],
    'p-tri':['三角旗',(g,w,h,t)=>{clip(g,w,h);const s=t*5;for(let j=0;j*s<h;j++)for(let x=(j%2?-s/2:0);x<w;x+=s){poly(g,[[x+1,j*s+1],[x+s-1,j*s+1],[x+s/2,j*s+s-1]]);g.fill();}}],
    'p-confetti':['彩纸屑',(g,w,h,t)=>{clip(g,w,h);const q=rand(42),s=t*5.4;g.lineCap='round';g.lineWidth=t*.8;for(let y=s/2;y<h+s/2;y+=s)for(let x=s/2;x<w+s/2;x+=s){const a=x+(q()-.5)*s*.5,b=y+(q()-.5)*s*.5,k=q();
      if(k<.3){g.beginPath();g.arc(a,b,t*.85,0,TAU);g.fill();}else if(k<.55){star(g,a,b,t*1.7,t*.75,5,q()*6);g.fill();}else if(k<.75){g.beginPath();g.arc(a,b,t*1.05,0,TAU);g.lineWidth=t*.6;g.stroke();}else{const r=q()*Math.PI;g.lineWidth=t*.8;g.beginPath();g.moveTo(a-Math.cos(r)*t*1.4,b-Math.sin(r)*t*1.4);g.lineTo(a+Math.cos(r)*t*1.4,b+Math.sin(r)*t*1.4);g.stroke();}}}],
    'p-hazard':['警示条',(g,w,h)=>{clip(g,w,h);const s=Math.max(18,h*.7);for(let x=-h;x<w;x+=s)poly(g,[[x,h],[x+h*.7,0],[x+h*.7+s/2,0],[x+s/2,h]]),g.fill();}],
  };
  const all={};
  const reg=(set,group,w,h,t)=>{for(const k in set){const [name,draw,solid]=set[k];all[k]={name,draw,solid:!!solid,group,w,h,t};}};
  reg(F,'frame',200,88,3);reg(L,'line',200,16,3);reg(P,'fill',160,96,3);
  for(const k of ['l-star','l-heart','l-vine'])all[k].h=22;all['p-hazard'].h=24;all['p-hazard'].w=240;
  return all;
})();
