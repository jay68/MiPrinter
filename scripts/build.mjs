// 打包成免安装的 Windows 程序：dist/MiPrinter-win32-x64/MiPrinter.exe
import {packager} from '@electron/packager';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dist=path.resolve(process.argv[2]||path.join(root,'dist')),exe=path.join(dist,'MiPrinter-win32-x64','MiPrinter.exe');
// 程序开着时覆盖会留下半新半旧的文件，先确认 exe 没被占用
if(fs.existsSync(exe)){try{fs.closeSync(fs.openSync(exe,'r+'));}catch{console.error('标签铺正在运行，先关掉它再打包。');process.exit(1);}}
const out=await packager({dir:root,out:dist,name:'MiPrinter',platform:'win32',arch:'x64',overwrite:true,asar:true,prune:false,icon:path.join(root,'electron/icon.ico'),electronLanguages:['zh-CN','en-US'],
  extraResource:['LICENSE','THIRD_PARTY_NOTICES.md','app/fonts/licenses'].map(f=>path.join(root,f)),appCopyright:'Copyright (c) 2026 jay68',win32metadata:{CompanyName:'jay68',ProductName:'标签铺',FileDescription:'标签铺'},ignore:p=>!!p&&!/^\/(app|electron|package\.json)(\/|$)/.test(p)});
console.log('已生成',out[0]);
