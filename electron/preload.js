'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('desk',{
  connect:mode=>ipcRenderer.invoke('bt:connect',mode),
  choose:id=>ipcRenderer.invoke('bt:choose',id),
  cancel:()=>ipcRenderer.invoke('bt:cancel'),
  saved:()=>ipcRenderer.invoke('bt:saved'),
  forget:()=>ipcRenderer.invoke('bt:forget'),
  onList:fn=>ipcRenderer.on('bt:list',(_e,v)=>fn(v)),
});
