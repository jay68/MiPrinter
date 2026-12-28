// 各组互不依赖，一起跑
import {spawn} from 'node:child_process';import path from 'node:path';import {fileURLToPath} from 'node:url';
const d=path.dirname(fileURLToPath(import.meta.url)),t0=Date.now(),jobs=[['core.test.mjs'],['layout.test.mjs'],['auto.test.mjs'],['print.test.mjs','print'],['print.test.mjs','fault']];
const r=await Promise.all(jobs.map(([f,...a])=>new Promise(res=>{let o='';const p=spawn(process.execPath,[path.join(d,f),...a]),k=setTimeout(()=>{o+='\n超时';p.kill();},75000);p.stdout.on('data',x=>o+=x);p.stderr.on('data',x=>o+=x);p.on('close',c=>{clearTimeout(k);console.log(o.trimEnd());res(c===0);});})));
console.log(`\n${r.every(Boolean)?'全部通过':'有失败'}，用时 ${((Date.now()-t0)/1000).toFixed(0)} 秒`);process.exit(r.every(Boolean)?0:1);
