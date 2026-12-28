// 把 npm 包里的字体和图标整理成 app/fonts、app/icons.js（都是生成物，不进仓库）
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
import icons from './icons.list.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),nm=path.join(root,'node_modules'),out=path.join(root,'app','fonts');
const FONTS=[ // [CSS 族名, [字重, 包, css 文件]...]
  ['Smiley',[400,'@chinese-fonts/dyh','dist/SmileySans-Oblique/result.css']],
  ['ChillRound',[400,'@chinese-fonts/hcqyt','dist/ChillRoundFRegular/result.css'],[700,'@chinese-fonts/hcqyt','dist/ChillRoundFBold/result.css']],
  ['WenKai',[400,'lxgw-wenkai-webfont','lxgwwenkai-regular.css'],[700,'lxgw-wenkai-webfont','lxgwwenkai-bold.css']],
  ['KuaiLe',[400,'@fontsource/zcool-kuaile','400.css']],
  ['HuangYou',[400,'@fontsource/zcool-qingke-huangyou','400.css']],
  ['XiaoWei',[400,'@fontsource/zcool-xiaowei','400.css']],
  ['MaShan',[400,'@fontsource/ma-shan-zheng','400.css']],
  ['ZhiMang',[400,'@fontsource/zhi-mang-xing','400.css']],
  ['FusionPixel',[400,'@fontsource/fusion-pixel-12px-proportional-sc','400.css']],
  ['Bebas',[400,'@fontsource/bebas-neue','400.css']],
  ['Pacifico',[400,'@fontsource/pacifico','400.css']],
  ['Fredoka',[400,'@fontsource/fredoka','400.css'],[700,'@fontsource/fredoka','600.css']],
  ['PressStart',[400,'@fontsource/press-start-2p','400.css']],
  ['Caveat',[400,'@fontsource/caveat','400.css'],[700,'@fontsource/caveat','700.css']],
];
const stamp=path.join(out,'.stamp'),sig=[fs.readFileSync(fileURLToPath(import.meta.url),'utf8'),fs.readFileSync(path.join(root,'scripts/icons.list.mjs'),'utf8'),fs.readFileSync(path.join(root,'package.json'),'utf8')].join('').length+':'+fs.statSync(path.join(root,'package.json')).mtimeMs;
if(!process.argv.includes('--force')&&fs.existsSync(stamp)&&fs.existsSync(path.join(root,'app/icons.js'))&&fs.readFileSync(stamp,'utf8')===sig){process.exit(0);}
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(path.join(out,'licenses'),{recursive:true});
let css='',files=0,bytes=0;
for(const [family,...faces] of FONTS)for(const [weight,pkg,file] of faces){
  const src=path.join(nm,pkg,file),dir=path.dirname(src);let i=0;
  for(const [,b] of fs.readFileSync(src,'utf8').matchAll(/@font-face\s*\{([^}]*)\}/g)){
    const url=/url\(\s*["']?([^"')]+\.woff2)["']?\s*\)/.exec(b)?.[1],range=/unicode-range:\s*([^;}]+)/.exec(b)?.[1]?.trim();
    if(!url)continue;
    const name=`${family}-${weight}-${i++}.woff2`,data=fs.readFileSync(path.join(dir,decodeURIComponent(url)));
    fs.writeFileSync(path.join(out,name),data);files++;bytes+=data.length;
    css+=`@font-face{font-family:"${family}";font-weight:${weight};font-display:block;src:url(${name}) format("woff2");${range?`unicode-range:${range}`:''}}\n`;
  }
  if(!i)throw Error('没有解析到字体：'+src);
  // 字体本身都是 OFL。有些包的 LICENSE 是打包者的 MIT 声明，两份都要带上；包里缺 OFL 原文的，用 scripts/licenses 里的官方原文
  const lic=path.join(nm,pkg,'LICENSE'),mit=/MIT License/.test(fs.readFileSync(lic,'utf8')),ofl=[path.join(root,'scripts/licenses',family+'-OFL.txt'),path.join(nm,pkg,'OFL.txt'),...(mit?[]:[lic])].find(f=>fs.existsSync(f));
  if(!ofl||!/SIL OPEN FONT LICENSE/i.test(fs.readFileSync(ofl,'utf8')))throw Error('缺少 OFL 许可证：'+family);
  fs.copyFileSync(ofl,path.join(out,'licenses',family+'-OFL.txt'));if(mit)fs.copyFileSync(lic,path.join(out,'licenses',family+'-webfont-package-MIT.txt'));
}
fs.writeFileSync(path.join(out,'fonts.css'),css);
const groups={},paths={},lines={};
const read=(k,w)=>{const svg=fs.readFileSync(path.join(nm,`@phosphor-icons/core/assets/${w}/${k}-${w}.svg`),'utf8');if(/<(circle|rect|line|polyline|polygon|ellipse)\b/.test(svg))throw Error('图标含非路径图形：'+k);return [...svg.matchAll(/ d="([^"]+)"/g)].map(m=>m[1]).join('');};
for(const [g,list] of Object.entries(icons)){groups[g]=[];
  for(const it of list.split('|')){const [k,zh]=it.split('=');paths[k]=read(k,'fill');lines[k]=read(k,'bold');groups[g].push([k,zh]);}}
const UI='text-t qr-code barcode image shapes minus plus rectangle arrow-u-up-left arrow-u-up-right floppy-disk magnifying-glass trash copy text-align-left text-align-center text-align-right align-left align-center-horizontal align-right align-top align-center-vertical align-bottom arrow-line-up arrow-line-down split-horizontal split-vertical x caret-left caret-right caret-up caret-down printer file-plus download-simple upload-simple corners-out grid-nine check bluetooth text-b text-italic arrows-out-line-vertical smiley-sticker'.split(' ');
const ui=Object.fromEntries(UI.map(k=>[k,[...fs.readFileSync(path.join(nm,`@phosphor-icons/core/assets/bold/${k}-bold.svg`),'utf8').matchAll(/ d="([^"]+)"/g)].map(m=>m[1]).join('')]));
fs.copyFileSync(path.join(nm,'@phosphor-icons/core/LICENSE'),path.join(out,'licenses','Phosphor-Icons-LICENSE.txt'));
fs.writeFileSync(path.join(root,'app','icons.js'),`'use strict';\n/* 由 scripts/assets.mjs 从 Phosphor Icons（MIT）生成 */\nconst ICON_GROUPS=${JSON.stringify(groups)};\nconst ICONS=${JSON.stringify(paths)};\nconst ICONS_LINE=${JSON.stringify(lines)};\nconst UI_ICONS=${JSON.stringify(ui)};\n`);
fs.writeFileSync(stamp,sig);
console.log(`字体 ${files} 个分片，${(bytes/1048576).toFixed(1)} MB；图案 ${Object.keys(paths).length} 个`);
