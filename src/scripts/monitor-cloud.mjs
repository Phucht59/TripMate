import { publicEntry } from './public-entry.mjs';
import { readFile } from 'node:fs/promises';
import { resolve4, resolveCname, resolveMx, resolveTxt } from 'node:dns/promises';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const [tier,expected,...options]=process.argv.slice(2);
assert(['stg','prod'].includes(tier));
const stg=tier==='stg';
const web=stg?'https://tripmate-stg-518b6.web.app':'https://heytripmate.me';
const api=stg?'https://tripmate-stg-api-518b6.vercel.app':'https://api.heytripmate.me';
const deployed=options.includes('--deployed-contract');
const postShell=options.includes('--post-shell');
const apiPin=options.filter(flag=>flag.startsWith('--api-release='));
if(options.length){
  assert(options.every(flag=>['--deployed-contract','--post-shell'].includes(flag) || /^--api-release=[0-9a-f]{40}$/.test(flag)));
  assert.match(expected,/^[0-9a-f]{40}$/);
  assert(apiPin.length<=1);
}
// A web-only release may retain its existing API. Require both exact SHAs
// and verify the server and contract trees before accepting this pairing.
const expectedApi=apiPin.length?apiPin[0].slice('--api-release='.length):expected;
if(apiPin.length)execFileSync('git',['diff','--exit-code','--quiet',expectedApi,expected,'--',
  ':(top)src/services/api',':(top)src/packages/api-contract',':(top)src/firebase',':(top)src/supabase']);
const contract=JSON.parse(deployed
  ?execFileSync('git',['show',expected+':src/packages/api-contract/openapi.json'],{encoding:'utf8',maxBuffer:8*1024*1024})
  :await readFile('packages/api-contract/openapi.json','utf8'));
const release={};
const checks=[];
async function check(name,test){
  const start=performance.now();
  try{await test();checks.push({name,ok:true,ms:Math.round(performance.now()-start)});}
  catch(e){checks.push({name,ok:false,ms:Math.round(performance.now()-start),code:e.cause?.code??e.code??e.name});process.exitCode=1;}
}
async function probe(base,path,status=200,origin=web,method='GET'){
  const response=await fetch(base+path,{redirect:'error',headers:base===api?{origin}:{},method,signal:AbortSignal.timeout(15000)});
  assert.equal(response.status,status);
  if(base===api){
    assert(response.headers.get('x-request-id'));
    assert.match(response.headers.get('cache-control')??'',/no-store/);
    assert.equal(response.headers.get('access-control-allow-origin'),origin===web?web:null);
  }
  return response;
}
const tests={
  'HTTPS SPA and CSP':async()=>{
    const home=await probe(web,'/');
    assert(home.headers.get('content-security-policy')?.includes(api));
    assert.equal(home.headers.get('x-content-type-options'),'nosniff');
    const shell=await home.text();
    assert.match(shell,/src="\/assets\/[^"]+\.js"/);
    const planner=await probe(web,'/trips/route-check/planner');
    assert.equal(planner.headers.get('content-security-policy'),home.headers.get('content-security-policy'));
    assert.equal(planner.headers.get('x-content-type-options'),'nosniff');
    // A split entry must match the direct route byte for byte apart from
    // its own cover preloads and the declared workspace stylesheet.
    const styles=/href="(\/assets\/entry-[a-f0-9]{16}\.css)" data-workspace-css="(\/assets\/index-[\w-]+\.css)"/;
    if(shell.includes('data-workspace-css')){
      const match=shell.match(styles);
      assert(match);
      const css=await probe(web,match[1]);
      assert.match(css.headers.get('content-type')??'',/text\/css/);
      const body=await css.text();
      assert.match(body,/\.tm-auth-form/);
      assert.equal(match[1],'/assets/entry-'+createHash('sha256').update(body).digest('hex').slice(0,16)+'.css');
      assert.equal(await (await probe(web,'/auth')).text(),shell);
      for(const [path,feature] of [['/explore','Explore'],['/places/ha-long','PlaceDetail']]){
        const route=await probe(web,path);
        assert.equal(route.headers.get('content-security-policy'),home.headers.get('content-security-policy'));
        const html=await route.text();
        assert(html.includes('rel="modulepreload" crossorigin href="/assets/'+feature+'-'));
        assert(html.includes('rel="stylesheet" crossorigin href="'+match[2]+'"'));
        assert(!html.includes('data-workspace-css'));
      }
    }
    const cover=/<link rel="preload" as="image" fetchpriority="high" href="\/assets\/catalog\/hoi-an-evening(?:-thumb|-mobile)?\.webp" media="[^"]+">/g;
    if(shell.includes('data-workspace-css'))assert.equal(shell.match(cover)?.length,3);
    const intro=await publicEntry();
    if(shell.includes('data-workspace-css'))assert(shell.includes(intro));
    assert.equal(await planner.text(),shell.replace(intro,'').replace('<script defer src=', '<script async src=').replace(cover,'').replace(styles,'href="$2"'));
  },
  'Hosting release':async()=>{
    const obj=await (await probe(web,'/release.json')).json();
    assert.equal(obj.tier,tier);assert.match(obj.release,/^[a-f0-9]{40}$/);release.web=obj.release;
  },
  'API readiness':async()=>{
    const obj=await (await probe(api,'/api/health')).json();
    assert(obj.ok && obj.provider==='resend' && obj.service==='tripmate-beta2');
    assert.match(obj.release,/^[a-f0-9]{40}$/);release.api=obj.release;
  },
  'Contract':async()=>{
    const spec=await (await probe(api,'/v1/openapi.json')).json();
    assert.deepEqual(spec,contract);
  },
  'Capabilities':async()=>{
    const caps=await (await probe(api,'/v1/capabilities')).json();
    assert(caps.media === true && caps.stories === true && caps.publicBrowsing === true);
  },
  'Catalog':async()=>assert((await (await probe(api,'/v1/places')).json()).items.length>0),
  'Identity required':async()=>assert.equal((await (await probe(api,'/v1/account',401)).json()).code,'sign-in-required'),
  'CORS preflight':()=>probe(api,'/v1/account',204,web,'OPTIONS'),
  'Deny unrelated origin':()=>probe(api,'/v1/account',403,'https://untrusted.invalid'),
  'Legacy OTP method':()=>probe(api,'/v5/auth/otp/request-verification',405),
  'Privacy':async()=>assert((await (await probe(web,'/data-deletion')).text()).includes('/settings/privacy')),
};
if(!stg)Object.assign(tests,{
  'A':async()=>assert((await resolve4('heytripmate.me')).length),
  'CNAME':async()=>assert((await resolveCname('api.heytripmate.me')).some(c=>c.includes('vercel'))),
  'DKIM':async()=>assert((await resolveTxt('resend._domainkey.heytripmate.me')).some(v=>v.join('').includes('p='))),
  'SPF':async()=>assert((await resolveTxt('send.heytripmate.me')).some(v=>v.join('').includes('v=spf1'))),
  'MX':async()=>assert((await resolveMx('send.heytripmate.me')).length),
});
if(postShell)tests['Asset lifetime and fresh shell']=async()=>{
  for (const path of ['/','/explore','/community','/release.json']) {
    const r=await probe(web,path);
    const cache=r.headers.get('cache-control')??'';
    if(path==='/' || path==='/explore' || path==='/community'){
      for(const directive of ['public','max-age=0','s-maxage=300','must-revalidate'])assert(cache.split(/,\s*/).includes(directive),path+' '+cache);
    }else assert.match(cache,/no-cache/);
    if(path!=='/')continue;
    const html=await r.text();
    for (const ext of ['js','css']) {
      const url=html.match(new RegExp('(/assets/index-[\\w-]+\\.'+ext+')'))?.[1];
      assert(url);
      const asset=await probe(web,url,200,web,'HEAD');
      assert.match(asset.headers.get('cache-control')??'',/max-age=31536000,\s*immutable/);
      assert.match(asset.headers.get('content-type')??'',ext==='js'?/javascript/:/text\/css/);
    }
  }
};
if(postShell)tests['Direct post preload and CSP']=async()=>{
  const response=await probe(web,'/posts/route-check?from=share');
  const policy=response.headers.get('content-security-policy');
  assert(policy?.includes(api));
  assert.equal(response.headers.get('x-content-type-options'),'nosniff');
  const body=await response.text();
  assert.match(body,/<link rel="modulepreload"[^>]+href="\/assets\/Community-[\w-]+\.js"/);
  assert.match(body,/<link rel="stylesheet"[^>]+href="\/assets\/index-[\w-]+\.css"/);
  const scripts=policy.split(';').map(s=>s.trim()).find(s=>s.startsWith('script-src '));
  const inline=[...body.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  if(!inline.length){
    const path=body.match(/<script async src="(\/assets\/language-[a-f0-9]{16}\.js)" blocking="render" fetchpriority="high"><\/script>/)?.[1];
    assert(path);
    const hint=await (await probe(web,path)).text();
    assert.equal(path,'/assets/language-'+createHash('sha256').update(hint).digest('hex').slice(0,16)+'.js');
  }
  for(const [,code] of inline){
    const hash=createHash('sha256').update(code.replace(/\r\n?/g,'\n')).digest('base64');
    assert(scripts?.split(/\s+/).includes("'sha256-"+hash+"'"));
  }
};
const checkRelease=()=>check('Matched release',async()=>{
  assert(release.api && release.web);
  if(expected)assert.equal(release.web,expected);
  assert.equal(release.api,expectedApi || release.web);
});
if(options.length){
  for(const name of ['Hosting release','API readiness']){
    await check(name,tests[name]);
    delete tests[name];
  }
  await checkRelease();
}
if(!process.exitCode){
  for(const [name,test] of Object.entries(tests))await check(name,test);
}
if(!options.length)await checkRelease();
console.log(JSON.stringify({at:new Date().toISOString(),tier,release,checks,ok:!process.exitCode},null,2));
