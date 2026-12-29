// Exercise the opening hint on isolated origins with real IndexedDB. No SDK,
// credentials or production requests. Run from src with Edge and WebKit installed.
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright-core';

const hint=await readFile(new URL('./community-start.js',import.meta.url),'utf8');
const pageUrl='https://tripmate.invalid/community';
const api='https://authority.invalid';
for(const engine of [chromium,webkit]){
  const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
  try{
    for(const mode of ['guest','existing','other-store','new-version','deleted','other-tab','rollback']){
      const context=await browser.newContext({serviceWorkers:'block'});
      try{
        const calls=[];
        const errors=[];
        await context.route('**/*',route=>{
          const request=route.request();
          if(request.url()===pageUrl)return route.fulfill({contentType:'text/html',
            body:'<!doctype html><link rel="preconnect" data-tripmate-api href="'+api+
              '" crossorigin'+(mode==='rollback'?'':' data-tripmate-guest="returning"')+'>'});
          calls.push(request);
          return route.fulfill({headers:{'access-control-allow-origin':new URL(pageUrl).origin},json:{items:[],nextCursor:null}});
        });
        const p=await context.newPage();
        p.on('pageerror',e=>errors.push(e.name));
        await p.goto(pageUrl);
        await p.evaluate(async mode=>{
          localStorage.setItem('tripmate.language','vi');
          localStorage.setItem('tripmate.theme','dark');
          const name='firebaseLocalStorageDb';
          await new Promise((resolve,reject)=>{
            const req=indexedDB.open(name,mode==='new-version'?2:1);
            req.onupgradeneeded=()=>{
              const store=req.result.createObjectStore('firebaseLocalStorage',{keyPath:'fbase_key'});
              if(mode==='existing')store.put({fbase_key:'fixture'});
              if(mode==='other-store')req.result.createObjectStore('unknown');
            };
            req.onsuccess=()=>{req.result.close();resolve()};
            req.onerror=()=>reject(req.error);
          });
          // Simulate deletion between enumeration and opening. The hint
          // must abort the upgrade and leave the deleted database absent.
          if(mode==='deleted'){
            const prior=await indexedDB.databases();
            await new Promise((resolve,reject)=>{
              const req=indexedDB.deleteDatabase(name);
              req.onsuccess=resolve;
              req.onerror=()=>reject(req.error);
            });
            Object.defineProperty(indexedDB,'databases',{configurable:true,value:async()=>prior});
          }
          for(const method of ['get','getAll','getAllKeys','getKey','openCursor','openKeyCursor','put','add','clear','delete']){
            IDBObjectStore.prototype[method]=()=>{window.forbidden=true;throw Error('Unexpected record access')};
          }
        },mode);
        if(mode==='other-tab'){
          const second=await context.newPage();
          await second.goto(pageUrl);
          await second.evaluate(()=>new Promise((resolve,reject)=>{
            const req=indexedDB.open('firebaseLocalStorageDb');
            req.onerror=()=>reject(req.error);
            req.onsuccess=()=>{
              const tx=req.result.transaction('firebaseLocalStorage','readwrite');
              tx.objectStore('firebaseLocalStorage').put({fbase_key:'other-tab'});
              tx.oncomplete=()=>{req.result.close();resolve()};
              tx.onabort=()=>reject(tx.error);
            };
          }));
          await second.close();
          await p.bringToFront();
        }
        await p.evaluate(hint);
        const state=await p.evaluate(async()=>{
          const result=await window.tripmateGuestFeed?.result;
          window.tripmateGuestFeed?.cancel();
          delete indexedDB.databases;
          return {sent:!!result?.ok,forbidden:!!window.forbidden,stores:(await indexedDB.databases()).length};
        });
        assert.deepEqual(state,{sent:mode==='guest',forbidden:false,stores:mode==='deleted'?0:1},mode);
        assert.equal(calls.length,mode==='guest'?1:0,mode);
        if(calls.length){
          assert.equal(calls[0].url(),api+'/v1/community?mode=for-you');
          assert.equal(calls[0].method(),'GET');
          assert.equal(calls[0].headers().authorization,undefined);
        }
        assert.deepEqual(errors,[]);
        console.log(engine.name(),mode,'OK');
      }finally{await context.close()}
    }
  }finally{await browser.close()}
}
