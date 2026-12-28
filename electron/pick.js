'use strict';
/* 从扫描到的设备里决定连哪一台。纯函数，便于测试。
   mode: auto 自动（开机、断线重连、点“连接”），pick 由用户在列表里选
   saved: 记住的打印机 {id,name}；waited: 已经扫描了多少毫秒 */
/* 还没读到名字时，系统会给“未知或不支持的设备 (蓝牙地址)”这类占位文字，文字随系统语言变，按结尾的地址识别 */
const realName=d=>{const n=(d?.deviceName||'').trim();return !n||(d.deviceId&&n.includes(d.deviceId))||/\((?:[0-9A-F]{2}[:-]){5}[0-9A-F]{2}\)$/i.test(n)?'':n;};
const isPrinter=n=>/printer|mjbqdyj|标签打印/i.test(n||'');
function pick(list,{mode='auto',saved=null,waited=0}={}){
  if(mode==='pick')return null;
  if(saved){const hit=list.find(d=>d.deviceId===saved.id);if(hit)return hit;}
  const c=list.filter(d=>isPrinter(realName(d)));
  // 没记住过：只有一台时直接用，留 1.2 秒看看附近是否还有第二台
  if(!saved)return c.length===1&&waited>=1200?c[0]:null;
  // 记住的那台一直没出现、又只有一台同名的：多半是恢复出厂后换了蓝牙地址
  const same=saved.name?c.filter(d=>realName(d)===saved.name):c;
  return same.length===1&&waited>=12000?same[0]:null;
}
module.exports={pick,isPrinter,realName};
