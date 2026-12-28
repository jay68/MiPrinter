// 由 electron/icon.svg 生成 icon.png 和多尺寸 icon.ico。运行：pnpm icon
const {app,BrowserWindow}=require('electron'),fs=require('fs'),path=require('path');
const dir=path.join(__dirname,'..','electron'),svg=fs.readFileSync(path.join(dir,'icon.svg')).toString('base64'),SIZES=[16,20,24,32,40,48,64,128,256];
app.setPath('userData',path.join(require('os').tmpdir(),'miprinter-icon'));
app.whenReady().then(async()=>{
  const w=new BrowserWindow({show:false});await w.loadURL('about:blank');
  const png=(await w.webContents.executeJavaScript(`(async()=>{const i=new Image();i.src='data:image/svg+xml;base64,${svg}';await i.decode();return ${JSON.stringify(SIZES)}.map(n=>{const c=document.createElement('canvas');c.width=c.height=n;c.getContext('2d').drawImage(i,0,0,n,n);return c.toDataURL().split(',')[1];});})()`)).map(b=>Buffer.from(b,'base64'));
  const head=Buffer.alloc(6);head.writeUInt16LE(1,2);head.writeUInt16LE(png.length,4);let at=6+16*png.length;
  const list=png.map((b,i)=>{const e=Buffer.alloc(16);e[0]=e[1]=SIZES[i]%256;e.writeUInt16LE(1,4);e.writeUInt16LE(32,6);e.writeUInt32LE(b.length,8);e.writeUInt32LE(at,12);at+=b.length;return e;});
  fs.writeFileSync(path.join(dir,'icon.ico'),Buffer.concat([head,...list,...png]));fs.writeFileSync(path.join(dir,'icon.png'),png.at(-1));
  console.log('图标已生成：'+SIZES.join(' '));app.quit();
}).catch(e=>{console.error(e);app.exit(1);});
