import {createServer} from 'node:http';
import {webkit,chromium} from 'playwright-core';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

// Standalone browser diagnostic. No Firebase, app or credentials.
const server=createServer((req,res)=>{
  res.setHeader('Cache-Control','no-store');
  if(req.url==='/pending')return;
  if(req.url==='/stream'){
    res.writeHead(200,{'Content-Type':'text/plain'});
    res.write('first\n');
    return;
  }
  res.writeHead(200,{'Content-Type':'text/html'});
  res.end('<!doctype html><title>Local reload</title>');
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+server.address().port;
const runs=[];
try{
  for(const [engine,driver,options] of [['webkit',webkit,{}],['edge',chromium,{channel:'msedge'}]]){
    const browser=await driver.launch(options);
    try{
      for(const mode of ['open','pagehide','visibilitychange','deferred']){
        for(let i=0;i<3;i++){
          const page=await browser.newPage();
          const row={engine,version:browser.version(),mode,i,errors:[]};
          runs.push(row);
          page.on('pageerror',e=>row.errors.push((e.name+':'+e.message).replace(/http:\/+127\.0\.0\.1:\d+/g,'')));
          await page.goto(base);
          row.status=await page.evaluate(async mode=>{
            const ctrl=new AbortController();
            const r=await fetch('/stream',{signal:ctrl.signal});
            const reader=r.body.getReader();
            await reader.read();
            reader.read().catch(()=>{});
            fetch('/pending',{signal:ctrl.signal}).catch(()=>{});
            const remove=()=>fetch('/pending',{method:'POST',body:'gone'}).catch(()=>{});
            if(mode==='deferred')window.addEventListener('visibilitychange',()=>setTimeout(remove,0));
            else if(mode!=='open')window.addEventListener(mode,remove);
            return r.status;
          },mode);
          assert.equal(row.status,200);
          await page.waitForTimeout(150);
          row.prior=row.errors.length;
          await page.reload();
          await page.waitForTimeout(150);
          console.log(engine,mode,i,row.errors);
          await page.close();
        }
      }
    }finally{await browser.close()}
  }
}finally{
  server.close();
  server.closeAllConnections();
  await writeFile('.local/m5-stream.json',JSON.stringify(runs,null,2)+'\n');
}
