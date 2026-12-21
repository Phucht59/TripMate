import {preview} from 'vite';
import {chromium,webkit,firefox} from 'playwright-core';
const srv=await preview({configFile:false,root:'.local/launch/hosting-prod',build:{outDir:'public'},preview:{port:4278,strictPort:true,host:'127.0.0.1'}});
try{for(const engine of [chromium,webkit,firefox]){
const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
try{for(const mode of ['normal','theme','storage']){
 const p=await browser.newPage({viewport:{width:390,height:844}});const errors=[];
 p.on('pageerror',e=>errors.push([e.name,e.message.slice(0,85)]));
 await p.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await p.addInitScript(mode=>{
 if(mode==='theme'){
 const old=Storage.prototype.getItem;
 Storage.prototype.getItem=function(k){if(k==='tripmate.theme')throw new DOMException('Denied test for theme','SecurityError');return old.call(this,k)};
 }
 if(mode==='storage')Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Denied test for localStorage','SecurityError')}});
 },mode);
 await p.goto('http://127.0.0.1:4278/auth');
 await p.locator('.tm-guest-entry').waitFor({timeout:3500}).catch(()=>{});
 await p.waitForTimeout(250);
 console.log(JSON.stringify({engine:engine.name(),mode,errors,children:await p.locator('#root>*').count(),actions:await p.locator('button:visible').count(),guest:await p.locator('.tm-guest-entry').isVisible()}));
 if(engine===chromium)await p.screenshot({path:'.local/audit21/isolated-'+mode+'.png'});
 await p.context().close();
}}finally{await browser.close()}
}}finally{await srv.close()}