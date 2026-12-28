// Build with online maps and private group wakeups. Community can start
// checking guest eligibility as the HTML arrives, before the first JS fetch.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
const tier=process.argv[2];
assert(['stg','prod'].includes(tier) && process.argv.length===3);
const web=tier==='prod'?'https://heytripmate.me':'https://tripmate-stg-518b6.web.app';
const res=await fetch(web,{method:'HEAD',redirect:'error',signal:AbortSignal.timeout(20000)});
assert(res.ok);
const live=res.headers.get('content-security-policy');
assert(live);
await import('./build-cloud-web.mjs');
assert.equal(process.env.VITE_MAP_SERVICES,'online');
assert.equal(process.env.VITE_GROUP_POINTER,'on');
const dir='.local/launch/hosting-'+tier;
const config=join(dir,'firebase.json');
const settings=JSON.parse(await readFile(config,'utf8'));
const policy=settings.hosting.headers.find(rule=>rule.source==='**').headers.find(h=>h.key==='Content-Security-Policy');
const digest=(script,encoding)=>createHash('sha256').update(script).digest(encoding);
for (const page of ['index','auth','workspace','community','explore','place']) {
  const path=join(dir,'public',page+'.html');
  const html=await readFile(path,'utf8');
  const [tag,code]=html.match(/<script>([^<]+)<\/script>/);
  assert(policy.value.includes("'sha256-"+digest(code,'base64')+"'"));
  // Only this exact, build-generated script can run inline. Its path check
  // still excludes direct post links served by the same HTML shell.
  if(page==='community')continue;
  const file='assets/language-'+digest(code,'hex').slice(0,16)+'.js';
  await writeFile(join(dir,'public',file),code);
  // Run the tiny public-entry check before the app module even in WebKit.
  const mode=page==='index'||page==='auth'?'defer':'async';
  await writeFile(path,html.replace(tag,'<script '+mode+' src="/'+file+'" blocking="render"></script>'));
}
const scripts=live.match(/script-src [^;]+/)[0];
const withoutHint=value=>value.replace(/ 'sha256-[A-Za-z0-9+/]{43}='/,'');
assert.equal(withoutHint(scripts),withoutHint(policy.value.match(/script-src [^;]+/)[0]),'Unexpected script policy');
const approved=policy.value.replace(/script-src [^;]+/,scripts);
const prior=approved.replace(' https://tile.openstreetmap.org','')
  .replace(' https://valhalla1.openstreetmap.de https://photon.komoot.io','');
assert(live===prior || live===approved,'Unexpected CSP drift');
assert.notEqual(prior,approved);
// Retain the pinned digest from this build, never an obsolete live digest.
assert(!policy.value.match(/script-src [^;]+/)[0].includes("'unsafe-inline'"));
await writeFile(config,JSON.stringify(settings,null,2));
console.log('Online maps and group signal enabled. Community start script digest verified.');
