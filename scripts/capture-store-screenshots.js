'use strict';
const fs=require('node:fs'),path=require('node:path');
(async()=>{
 const list=await (await fetch('http://127.0.0.1:9222/json/list')).json();
 const t=list.find(x=>x.type==='page'&&x.url==='chrome://newtab/');
 if(!t) throw new Error('FastDial New Tab page not found');
 const ws=new WebSocket(t.webSocketDebuggerUrl);
 await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true});});
 let id=0; const pending=new Map();
 ws.addEventListener('message',e=>{const m=JSON.parse(e.data),p=pending.get(m.id);if(!p)return;pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);});
 const send=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
 try {
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});
  await new Promise(r=>setTimeout(r,1500));
  const result=await send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false});
  const dir=path.join(process.cwd(),'store-assets','screenshots');fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'01-dashboard.png'),Buffer.from(result.data,'base64'));
  await send('Emulation.clearDeviceMetricsOverride');
  console.log('Captured actual FastDial New Tab at 1280x800');
 } finally {ws.close();}
})().catch(e=>{console.error(e);process.exit(1);});
