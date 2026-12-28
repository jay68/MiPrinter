'use strict';
/* ===== 规格：MJBQDYJ1-WC，203dpi = 8 点/mm，打印头 96 点(12mm)，纸宽 15mm ===== */
const HEAD=96, DPMM=8, MIN_LEN=80, MAX_LEN=1200, EDGE=12;

/* ===== 二维码（ISO/IEC 18004，版本 1–20） =====
   算法结构参照 Project Nayuki 的 QR Code generator library（MIT），声明见 THIRD_PARTY_NOTICES.md */
const QR=(()=>{
  const LV={L:0,M:1,Q:2,H:3}, FMT=[1,0,3,2], MAXV=20;
  const PER=[[7,10,15,20,26,18,20,24,30,18,20,24,26,30,22,24,28,30,28,28],[10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,28,26,26,26],
             [13,22,18,26,18,24,18,22,20,24,28,26,24,20,30,24,28,28,26,30],[17,28,22,16,22,28,26,26,24,28,24,28,22,24,24,30,28,28,26,28]];
  const BLK=[[1,1,1,1,1,2,2,2,2,4,4,4,4,4,6,6,6,6,7,8],[1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16],
             [1,1,2,2,4,4,6,6,8,8,8,10,12,16,12,17,16,18,21,20],[1,1,2,4,4,4,5,6,8,8,11,11,16,16,18,16,19,21,25,25]];
  const EXP=new Uint8Array(512), LOG=new Uint8Array(256);
  for(let i=0,x=1;i<255;i++){EXP[i]=x;LOG[x]=i;x<<=1;if(x&256)x^=0x11d;}
  for(let i=255;i<512;i++)EXP[i]=EXP[i-255];
  const mul=(a,b)=>a&&b?EXP[LOG[a]+LOG[b]]:0;
  function rs(data,deg){
    let g=[1];
    for(let i=0;i<deg;i++){const n=Array(g.length+1).fill(0);g.forEach((c,j)=>{n[j]^=c;n[j+1]^=mul(c,EXP[i]);});g=n;}
    const r=new Uint8Array(deg);
    for(const b of data){const f=b^r[0];r.copyWithin(0,1);r[deg-1]=0;for(let j=0;j<deg;j++)r[j]^=mul(g[j+1],f);}
    return r;
  }
  function rawBits(v){let r=(16*v+128)*v+64;if(v>1){const a=(v/7|0)+2;r-=(25*a-10)*a-55;if(v>6)r-=36;}return r;}
  const cap=(v,e)=>(rawBits(v)>>3)-PER[e][v-1]*BLK[e][v-1];
  const AN='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
  function segment(text){
    const bits=[], put=(v,n)=>{for(let i=n-1;i>=0;i--)bits.push(v>>>i&1);};
    if(/^\d+$/.test(text)){
      for(let i=0;i<text.length;i+=3){const s=text.slice(i,i+3);put(+s,s.length*3+1);}
      return {mode:1,count:text.length,cc:[10,12],bits};
    }
    if([...text].every(c=>AN.includes(c))){
      for(let i=0;i<text.length;i+=2)i+1<text.length?put(AN.indexOf(text[i])*45+AN.indexOf(text[i+1]),11):put(AN.indexOf(text[i]),6);
      return {mode:2,count:text.length,cc:[9,11],bits};
    }
    const b=new TextEncoder().encode(text);b.forEach(x=>put(x,8));
    return {mode:4,count:b.length,cc:[8,16],bits};
  }
  function codewords(text,e,boost=true){
    const s=segment(text);let v=1,need;
    for(;;v++){if(v>MAXV)throw Error('内容太长，二维码放不下');need=4+s.cc[v>9?1:0]+s.bits.length;if(need<=cap(v,e)*8)break;}
    if(boost)for(let k=e+1;k<4;k++)if(need<=cap(v,k)*8)e=k;
    const bits=[], put=(x,n)=>{for(let i=n-1;i>=0;i--)bits.push(x>>>i&1);};
    put(s.mode,4);put(s.count,s.cc[v>9?1:0]);for(const b of s.bits)bits.push(b);
    const max=cap(v,e)*8;put(0,Math.min(4,max-bits.length));while(bits.length%8)bits.push(0);
    for(let p=0xec;bits.length<max;p^=0xfd)put(p,8);
    const data=new Uint8Array(max/8);bits.forEach((b,i)=>data[i>>3]|=b<<(7-(i&7)));
    const nb=BLK[e][v-1],el=PER[e][v-1],raw=rawBits(v)>>3,short=nb-raw%nb,sl=(raw/nb|0)-el,blocks=[];
    for(let i=0,k=0;i<nb;i++){const n=sl+(i<short?0:1),d=data.slice(k,k+n);k+=n;blocks.push([d,rs(d,el)]);}
    const out=[];
    for(let i=0;i<=sl;i++)for(const [d] of blocks)if(i<d.length)out.push(d[i]);
    for(let i=0;i<el;i++)for(const [,c] of blocks)out.push(c[i]);
    return {v,e,data,out};
  }
  function make(text,level='M',opt={}){
    const {v,e,out}=codewords(text,LV[level],opt.boost!==false),n=v*4+17;
    const m=new Uint8Array(n*n),fn=new Uint8Array(n*n);
    const set=(x,y,b)=>{m[y*n+x]=b?1:0;fn[y*n+x]=1;};
    for(let i=0;i<n;i++){set(6,i,i%2===0);set(i,6,i%2===0);}
    for(const [cx,cy] of [[3,3],[n-4,3],[3,n-4]])for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){
      const x=cx+dx,y=cy+dy,d=Math.max(Math.abs(dx),Math.abs(dy));if(x>=0&&y>=0&&x<n&&y<n)set(x,y,d!==2&&d!==4);}
    if(v>1){
      const c=(v/7|0)+2,step=Math.floor((v*8+c*3+5)/(c*4-4))*2,pos=[6];
      for(let p=n-7;pos.length<c;p-=step)pos.splice(1,0,p);
      pos.forEach((x,i)=>pos.forEach((y,j)=>{
        if((i===0&&j===0)||(i===0&&j===c-1)||(i===c-1&&j===0))return;
        for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(x+dx,y+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1);}));
    }
    const format=k=>{
      const d=FMT[e]<<3|k;let r=d;for(let i=0;i<10;i++)r=r<<1^(r>>>9)*0x537;
      const b=(d<<10|r)^0x5412,g=i=>b>>>i&1;
      for(let i=0;i<6;i++)set(8,i,g(i));set(8,7,g(6));set(8,8,g(7));set(7,8,g(8));for(let i=9;i<15;i++)set(14-i,8,g(i));
      for(let i=0;i<8;i++)set(n-1-i,8,g(i));for(let i=8;i<15;i++)set(8,n-15+i,g(i));set(8,n-8,1);
    };
    format(0);
    if(v>6){let r=v;for(let i=0;i<12;i++)r=r<<1^(r>>>11)*0x1f25;const b=v<<12|r;
      for(let i=0;i<18;i++){const a=n-11+i%3,c=i/3|0;set(a,c,b>>>i&1);set(c,a,b>>>i&1);}}
    let i=0;
    for(let right=n-1;right>0;right-=2){if(right===6)right=5;
      for(let t=0;t<n;t++)for(let j=0;j<2;j++){const x=right-j,y=(right+1&2)===0?n-1-t:t;
        if(!fn[y*n+x]&&i<out.length*8){m[y*n+x]=out[i>>3]>>>(7-(i&7))&1;i++;}}}
    const MASK=[(x,y)=>(x+y)%2,(x,y)=>y%2,(x,y)=>x%3,(x,y)=>(x+y)%3,(x,y)=>((x/3|0)+(y/2|0))%2,(x,y)=>x*y%2+x*y%3,(x,y)=>(x*y%2+x*y%3)%2,(x,y)=>((x+y)%2+x*y%3)%2];
    const mask=k=>{for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(!fn[y*n+x]&&MASK[k](x,y)===0)m[y*n+x]^=1;};
    let best=opt.mask??-1;
    if(best<0){let low=Infinity;for(let k=0;k<8;k++){mask(k);format(k);const p=penalty(m,n);if(p<low){low=p;best=k;}mask(k);}}
    mask(best);format(best);
    return {n,m,v,level:'LMQH'[e],mask:best};
  }
  function penalty(m,n){
    let p=0,dark=0;const at=(x,y)=>m[y*n+x];
    for(let d=0;d<2;d++)for(let a=0;a<n;a++){
      let run=0,last=-1,line='';
      for(let b=0;b<n;b++){const c=d?at(a,b):at(b,a);line+=c;if(c===last){run++;if(run===5)p+=3;else if(run>5)p++;}else{last=c;run=1;}}
      for(const pat of ['10111010000','00001011101'])for(let k=line.indexOf(pat);k>=0;k=line.indexOf(pat,k+1))p+=40;
    }
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){const c=at(x,y);dark+=c;if(x&&y&&c===at(x-1,y)&&c===at(x,y-1)&&c===at(x-1,y-1))p+=3;}
    return p+Math.floor(Math.abs(dark*20-n*n*10)/(n*n))*10;
  }
  return {make,codewords:(t,l,b)=>codewords(t,LV[l],b),rs};
})();

/* ===== Code 128（自动在 B / C 码集间切换） ===== */
const C128=('212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 '+
 '212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 '+
 '314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 '+
 '214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112').split(' ');
function code128(s){
  if(!s)throw Error('条形码内容为空');
  if(!/^[\x20-\x7e]+$/.test(s))throw Error('条形码只支持英文、数字和常用符号');
  const run=i=>/^\d*/.exec(s.slice(i))[0].length,codes=[];
  let i=0,c=run(0)>=4||(s.length===2&&run(0)===2);
  if(c&&run(0)===s.length&&s.length%2)c=false;
  codes.push(c?105:104);
  while(i<s.length){
    const r=run(i);
    if(c){if(r>=2){codes.push(+s.slice(i,i+2));i+=2;}else{codes.push(100);c=false;}}
    else if(r%2===0&&(r>=6||(r>=4&&(i===0||i+r===s.length)))){codes.push(99);c=true;}
    else codes.push(s.charCodeAt(i++)-32);
  }
  codes.push(codes.reduce((a,v,k)=>a+v*(k||1),0)%103,106);
  const mods=[];for(const k of codes)[...C128[k]].forEach((w,j)=>{for(let q=0;q<+w;q++)mods.push(j%2?0:1);});
  return {codes,mods};
}

/* ===== 打印机协议 ===== */
const Proto=(()=>{
  const hex=s=>Uint8Array.from(s.match(/../g),h=>parseInt(h,16));
  const KEY=hex('99b829436cdd5647aadb8816f73e8644'),IV=hex('0001020f3cf899ababcd25318df446b1');
  const T=Uint32Array.from({length:256},(_,i)=>{for(let k=0;k<8;k++)i=i&1?i>>>1^0xedb88320:i>>>1;return i;});
  const crc=b=>{let c=~0x76953521>>>0;for(const x of b)c=T[(c^x)&255]^c>>>8;return ~c>>>0;};
  const le=(v,n)=>Array.from({length:n},(_,i)=>Math.floor(v/256**i)&255);
  let key;const getKey=()=>key??=crypto.subtle.importKey('raw',KEY,'AES-CBC',false,['encrypt','decrypt']);
  // WebCrypto 固定用 PKCS#7，设备要零填充：先补零到整块，再丢掉多出来的那一块。
  async function enc(p){const z=new Uint8Array(Math.ceil(p.length/16)*16);z.set(p);
    return new Uint8Array(await crypto.subtle.encrypt({name:'AES-CBC',iv:IV},await getKey(),z)).slice(0,z.length);}
  async function dec(c){const k=await getKey(),tail=new Uint8Array(await crypto.subtle.encrypt({name:'AES-CBC',iv:c.slice(-16)},k,new Uint8Array(0)));
    const j=new Uint8Array(c.length+16);j.set(c);j.set(tail,c.length);
    return new Uint8Array(await crypto.subtle.decrypt({name:'AES-CBC',iv:IV},k,j));}
  async function frame(p){const c=await enc(Uint8Array.from(p));return Uint8Array.from([0xa3,0x20,...le(c.length,2),...c,...le(crc(c),4)]);}
  const cmd=(g,c,b=[])=>frame([0x11,g,c,...le(b.length,2),...b]);
  const start=len=>cmd(5,0x0b,[...le(HEAD,2),...le(len,2),1,0,0]);
  const finish=more=>cmd(5,0x0c,[1,2,0,0,0,2,1,0,more?1:0]);
  const data=r=>{const n=Math.ceil(r.length/1800);
    return Promise.all(Array.from({length:n},(_,i)=>cmd(5,0x0d,[...le(i+1,2),...le(n,2),0x10,0x0c,0,0,0,0,0,...r.slice(i*1800,i*1800+1800)])));};
  /* 收包。通知会分段、粘连，偶尔还会丢一截，所以不按“先读头、再等够长度”来做，
     而是在手头的数据里直接找校验通过的完整帧：找到就取走，它前面凑不齐的残段随之作废；
     剩下的从第一个可能的帧头开始留着，等下一段数据。 */
  const frameEnd=(d,i)=>{ // 从 i 开始的帧在哪里结束。不像帧头返回 0，头还没收全返回 Infinity
    if(d[i]!==0xa3)return 0;
    const mode=d[i+1],size=d[i+2]+d[i+3]*256;
    if(mode!==undefined&&mode!==0&&mode!==0x20)return 0;
    if(Number.isNaN(size))return Infinity;
    return mode===0x20&&(size===0||size%16)?0:i+size+8;
  };
  const intact=(d,i,end)=>crc(d.subarray(i+4,end-4))===new DataView(d.buffer,end-4,4).getUint32(0,true);
  class Reader{
    rest=new Uint8Array(0);
    async push(chunk){
      const d=new Uint8Array(this.rest.length+chunk.length);d.set(this.rest);d.set(chunk,this.rest.length);
      const frames=[];let i=0,keep=d.length;
      while(i<d.length){
        const end=frameEnd(d,i);
        if(end&&end<=d.length&&intact(d,i,end)){frames.push({sealed:d[i+1]===0x20,body:d.slice(i+4,end-4)});i=end;keep=d.length;}
        else{if(end>d.length)keep=Math.min(keep,i);i++;}
      }
      this.rest=d.slice(keep);
      const seen=[];for(const f of frames){const m=parse(f.sealed?await dec(f.body):f.body);if(m)seen.push(m);}
      return seen;
    }
  }
  function parse(p){
    if(p.length<5)return null;
    const end=Math.min(p.length,5+(p[3]|p[4]<<8)),msg={g:p[1],c:p[2],tags:{}};
    for(let i=5;i+3<=end;){const n=p[i+1]|p[i+2]<<8;if(i+3+n>end)break;msg.tags[p[i]]=p.slice(i+3,i+3+n);i+=3+n;}
    if(msg.g===1&&(msg.c===0x12||msg.c===0x13))msg.flags=msg.tags[1];
    if(msg.g===1&&msg.c===0x1f){msg.flags=msg.tags[2];const f=msg.tags[1];if(f?.length===4)msg.free=(f[0]|f[1]<<8|f[2]<<16)+f[3]*2**24;}
    return msg;
  }
  return {enc,dec,crc,cmd,start,data,finish,Reader,parse,
    SVC:'0000fe95-0000-1000-8000-00805f9b34fb',TX:'0000001f-0000-1000-8000-00805f9b34fb',RX:'00000020-0000-1000-8000-00805f9b34fb'};
})();

/* 横向点阵 → 打印头行数据：顺时针转 90°，每行 12 字节，最高位是最左点 */
function packRaster(mono,len,flip){
  const out=new Uint8Array(len*12);
  for(let y=0;y<HEAD;y++)for(let x=0;x<len;x++)if(mono[y*len+x]){
    const r=flip?len-1-x:x,d=flip?y:HEAD-1-y;out[r*12+(d>>3)]|=128>>(d&7);}
  return out;
}

/* ===== 变量与表格 ===== */
function fill(text,ctx){
  return text.replace(/\{([^{}\n]+)\}/g,(m,k)=>{
    k=k.trim();let t;
    if(ctx.row&&k in ctx.row)return ctx.row[k];
    if((t=/^日期\s*([+-]\s*\d+)?$/.exec(k))){const d=new Date(ctx.now);d.setDate(d.getDate()+Number((t[1]||'0').replace(/\s/g,'')));
      return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(n=>String(n).padStart(2,'0')).join('-');}
    if(k==='时间'){const d=new Date(ctx.now);return [d.getHours(),d.getMinutes()].map(n=>String(n).padStart(2,'0')).join(':');}
    if((t=/^序号(?:[:：](\d))?$/.exec(k)))return String(ctx.seq).padStart(+(t[1]||0),'0');
    return m;
  });
}
function parseTable(raw){
  const first=raw.split('\n')[0],sep=first.includes('\t')?'\t':first.includes(',')?',':'\t',rows=[];
  let cur=[],cell='',q=false;
  for(let i=0;i<raw.length;i++){const c=raw[i];
    if(q){if(c==='"'){if(raw[i+1]==='"'){cell+='"';i++;}else q=false;}else cell+=c;}
    else if(c==='"'&&cell==='')q=true;
    else if(c===sep){cur.push(cell);cell='';}
    else if(c==='\n'){cur.push(cell);rows.push(cur);cur=[];cell='';}
    else if(c!=='\r')cell+=c;}
  cur.push(cell);rows.push(cur);
  const keep=rows.filter(r=>r.some(c=>c.trim()));
  if(keep.length<1)return {cols:[],rows:[]};
  const cols=keep[0].map((c,i)=>c.trim().replace(/[{}\n]/g,'')||`列${i+1}`);
  return {cols,rows:keep.slice(1).map(r=>{const o=Object.create(null);cols.forEach((c,i)=>o[c]=(r[i]??'').trim());return o;})};
}
