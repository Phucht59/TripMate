import {createServer} from 'vite';
import {createServer as http} from 'node:http';
import assert from 'node:assert/strict';
import {chromium,webkit,firefox} from 'playwright-core';
// Keep Playwright routing disabled. A real loopback origin exercises the
// browser's preflight and response caches across revocation and account changes.
const web='http://127.0.0.1:4198';
let reads=0,pre=0;
const backend=http((req,res)=>{
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('Access-Control-Allow-Origin',web);
  res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');
  res.setHeader('Access-Control-Allow-Methods','GET,OPTIONS');
  res.setHeader('Access-Control-Max-Age','600');
  if(req.method==='OPTIONS'){pre++;res.writeHead(204);res.end();return}
  reads++;
  if(req.headers.authorization!=='Bearer owner'||reads===3){res.writeHead(404);res.end('{}');return}
  res.end(JSON.stringify({revision:reads}));
});
await new Promise(resolve=>backend.listen(0,'127.0.0.1',resolve));
process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='http://127.0.0.1:'+backend.address().port;
const srv=await createServer({root:'apps/web',server:{host:'127.0.0.1',port:4198,strictPort:true,hmr:false}});
try{
 await srv.listen();
 for(const engine of [chromium,webkit,firefox]){
  const b=await engine.launch(engine===chromium?{channel:'msedge'}:{});
  try{
   const page=await b.newPage();
   await page.goto(web+'/privacy.html');
   for(const path of ['/v1/posts/post-one','/v1/community','/v1/inbox/test/messages','/v1/trips','/v1/account','/v1/saved','/v1/guides','/v1/notifications']){
   reads=0;pre=0;
   const results=await page.evaluate(async path=>{
     const {api}=await import('/src/lib/api.ts');
     const {useSession}=await import('/src/lib/session.ts');
     const out=[];
     for(const [index,actor] of ['owner','owner','owner','other','owner'].entries()){
       useSession.setState({generation:index<3?1:index,user:{uid:actor,getIdToken:async()=>actor},verified:true});
       try{out.push((await api(path)).revision)}catch(e){out.push(e.status)}
     }
     return out
   },path);
   console.log(engine.name(),path,reads,pre,results);
   assert.deepEqual(results,[1,2,404,404,5]);assert.equal(reads,5);
   assert(pre>0&&pre<reads);
   }
  }finally{await b.close()}
 }
}finally{await srv.close();backend.close()}
