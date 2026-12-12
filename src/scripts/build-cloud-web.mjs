import { readFile, writeFile, readdir, access, mkdir } from 'node:fs/promises';
import { build } from 'vite';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';

const tier = process.argv[2];
assert(['stg','prod'].includes(tier));
const staging = tier === 'stg';
const project = staging ? 'tripmate-stg-518b6' : 'tripmate-518b6';
const web = staging ? 'https://tripmate-stg-518b6.web.app' : 'https://heytripmate.me';
const api = staging ? 'https://tripmate-stg-api-518b6.vercel.app' : 'https://api.heytripmate.me';
const release = process.env.TRIPMATE_RELEASE || '';
assert.match(release, /^[a-f0-9]{40}$/);
for (const name of ['FIRESTORE_EMULATOR_HOST','FIREBASE_AUTH_EMULATOR_HOST','VITE_FIREBASE_AUTH_EMULATOR_URL']) {
  assert(!process.env[name], 'Unexpected emulator setting ' + name);
}
const sdk = JSON.parse(await readFile('.local/launch/'+tier+'-sdk.json','utf8')).result.sdkConfig;
assert.equal(sdk.projectId, project);
assert.equal(sdk.authDomain, project + '.firebaseapp.com');
assert(sdk.apiKey && sdk.appId);
const base = resolve('.local/launch/hosting-' + tier);
await mkdir(base, {recursive:true});
const out = join(base, 'public');
Object.assign(process.env, {
  VITE_FIREBASE_PROJECT_ID: project, VITE_API_BASE_URL: api,
  VITE_FIREBASE_AUTH_DOMAIN: sdk.authDomain, VITE_FIREBASE_APP_ID: sdk.appId, VITE_FIREBASE_API_KEY: sdk.apiKey,
  VITE_FIREBASE_AUTH_EMULATOR_URL: '',
});
await build({root:resolve('apps/web'),mode:'production',envFile:false,build:{outDir:out,emptyOutDir:true}});
for (const path of ['privacy.html','data-deletion.html','data-deletion.js']) {
  const file = join(out,path);
  await writeFile(file,(await readFile(file,'utf8')).replaceAll('https://api.heytripmate.me',api).replaceAll('https://heytripmate.me',web));
}
const config = JSON.parse(await readFile('firebase/firebase.json','utf8'));
const hosting = JSON.parse(JSON.stringify(config.hosting).replaceAll('https://api.heytripmate.me',api)
  .replaceAll('tripmate-518b6.firebaseapp.com',sdk.authDomain));
hosting.site = project;
hosting.public = 'public';
if (staging) hosting.headers[0].headers.push({key:'X-Robots-Tag',value:'noindex, nofollow, noarchive'});
await writeFile(join(base,'firebase.json'),JSON.stringify({hosting},null,2));
await writeFile(join(out,'robots.txt'),staging ? 'User-agent: *\nDisallow: /\n' : 'User-agent: *\nDisallow: /auth\nDisallow: /inbox\nDisallow: /settings\nDisallow: /trips/\n');
await writeFile(join(out,'release.json'),JSON.stringify({release,tier,project}));
await access(join(out,'assets/brand/approved-app-icon.png'));
let compiled = '';
for (const file of await readdir(out,{recursive:true})) {
  assert(!/(^|[\\/])(demo|fixtures?|\.env)([.\\/]|$)/i.test(file));
  if (/\.(js|html|json|css)$/.test(file)) compiled += await readFile(join(out,file),'utf8');
}
assert(!/demo-tripmate-foundation|demo-owner|local-emulator|\/assets\/demo\/|BEGIN PRIVATE KEY|sb_secret_|re_[a-zA-Z0-9]{25,}/.test(compiled));
assert(compiled.includes(api) && compiled.includes(sdk.appId));
if(staging) assert(!compiled.includes('api.heytripmate.me') && !compiled.includes('tripmate-518b6.firebaseapp.com'));
else assert(!compiled.includes('tripmate-stg-'));
console.log('Bundle verified', project, release);
