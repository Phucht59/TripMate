import {createServer} from 'vite';
import {chromium,firefox,webkit} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

process.env.VITE_FIREBASE_PROJECT_ID='';
process.env.VITE_API_BASE_URL='';
const baseURL='http://127.0.0.1:4390';
const server=await createServer({root:'apps/web',cacheDir:'node_modules/.vite-otp',server:{host:'127.0.0.1',port:4390,strictPort:true,hmr:false}});
async function test(engine){
 const browser=await engine.launch(engine===chromium?{channel:'msedge'}:{});
 try{
  for(const lang of ['vi','en']){
   const page=await browser.newPage({baseURL,colorScheme:'dark',viewport:{width:1440,height:900}});
   const dir='../docs/refinement/otp/'+engine.name()+'-'+lang;
   await mkdir(dir,{recursive:true});
   const calls=[],errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(5000);
   await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==baseURL)return route.abort();
    if(url.pathname.startsWith('/v1/auth/otp/')){
     calls.push([url.pathname.split('/').pop(),route.request().postDataJSON().locale]);
     return route.fulfill(url.pathname.includes('/request-')?{json:{ok:true,cooldownSeconds:60}}:{status:400,json:{code:'invalid-code'}});
    }
    if(url.pathname.startsWith('/v1/'))return route.fulfill({json:url.pathname==='/v1/account'?{profile:{handle:'qa',displayName:'QA',tastes:[]}}:{items:[],nextCursor:null}});
    return route.continue();
   });
   await page.addInitScript(lang=>localStorage.setItem('tripmate.language',lang),lang);
   const login=async verified=>page.evaluate(async verified=>{
    const {useSession}=await import('/src/lib/session.ts');
    useSession.setState({ready:true,user:{uid:'qa',email:'qa@example.test',getIdToken:async()=>'local'},verified,generation:verified?2:1});
   },verified);
   const go=path=>page.evaluate(path=>{history.pushState({},'',path);dispatchEvent(new PopStateEvent('popstate'))},path);
   const submit=async selector=>{
    const response=page.waitForResponse(r=>r.url().includes('/v1/auth/otp/'));
    await page.locator(selector).click();await response;
   };
   const code=async()=>{await page.locator('input[autocomplete=one-time-code]').pressSequentially('123456')};
   await page.goto('/auth/reset');
   await page.locator('input[type=email]').fill('qa@example.test');
   await submit('form .tm-primary');
   await code();
   await page.locator('input[name=password]').fill('TestOnly123');
   await submit('form .tm-primary');
   await go('/auth');await login(false);
   await page.locator('.tm-auth-verification').waitFor();
   await submit('.tm-auth-verification form button[type=button]');
   await page.evaluate(()=>document.fonts.ready);
   await page.screenshot({path:dir+'/verify.png'});
   await code();await submit('.tm-auth-verification form .tm-primary');
   await login(true);
   await page.locator('.tm-shell').first().waitFor();
   await go('/settings/privacy');
   await page.locator('.tm-privacy-actions .tm-danger-outline').click();
   await submit('dialog form .tm-primary');
   await code();await submit('dialog form .tm-primary');
   assert.deepEqual(calls,['request-password-reset','confirm-password-reset','request-verification','verify-email','request-data-deletion','confirm-data-deletion'].map(action=>[action,lang]));
   assert.deepEqual(errors,[]);
   await writeFile(dir+'/report.json',JSON.stringify({calls,errors},null,2));
   console.log(engine.name(),lang,calls.length);
   await page.close();
  }
 }finally{await browser.close()}
}
try{
 await server.listen();
 for(const engine of [chromium,webkit,firefox])await test(engine);
}finally{await server.close()}
