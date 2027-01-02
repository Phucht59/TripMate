import { readFile, writeFile, readdir, access, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { build } from 'vite';
import { publicEntry } from './public-entry.mjs';
import { entryShell } from './entry-css.mjs';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';

const tier = process.argv[2];
assert(['stg','prod'].includes(tier));
const staging = tier === 'stg';
const existingPolicy = process.argv.includes('--existing-policy');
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
const probe = process.argv.includes('--probe');
if (probe) assert(staging);
const base = resolve('.local/launch/' + (probe ? 'probe-' : '') + 'hosting-' + tier);
await mkdir(base, {recursive:true});
const out = join(base, 'public');
Object.assign(process.env, {
  VITE_TRIPMATE_DISC: !staging && process.env.TRIPMATE_DISC_RELEASE==='smart' ? 'smart' :
    !staging && process.env.TRIPMATE_DISC_RELEASE==='on' ? 'online' : 'off',
  VITE_FIREBASE_PROJECT_ID: project, VITE_API_BASE_URL: api,
  VITE_FIREBASE_AUTH_DOMAIN: sdk.authDomain, VITE_FIREBASE_APP_ID: sdk.appId, VITE_FIREBASE_API_KEY: sdk.apiKey,
  VITE_FIREBASE_AUTH_EMULATOR_URL: '',
  VITE_TRIPMATE_COMPANION: !staging && process.env.TRIPMATE_DISC_RELEASE==='smart' &&
    process.env.TRIPMATE_COMPANION!=='off' ? 'on' : 'off',
  VITE_MAP_SERVICES: existingPolicy ? 'local' : 'online',
  VITE_GROUP_POINTER: existingPolicy ? 'off' : 'on',
});
const bundle = await build({root:resolve('apps/web'),mode:'production',envDir:false,build:{outDir:out,emptyOutDir:true}});
// Open the connection while the shell downloads. No credentials or data are requested.
const entry = join(out, 'index.html');
const html = await readFile(entry,'utf8');
assert(html.includes('<head>'));
// Start the optional dictionary alongside the app only for a saved English
// preference. Authorize this exact hint, leaving the default CSP intact.
assert(!Array.isArray(bundle));
const dictionary = bundle.output.find(file => file.type === 'chunk' && file.facadeModuleId?.replaceAll('\\','/').endsWith('/lib/english.ts'));
assert(dictionary && /^assets\/english-[\w-]+\.js$/.test(dictionary.fileName));
// Share the existing CSP-authorized hint. Community needs no extra script
// request, and its path check excludes direct posts served from the same HTML.
const palette = await readFile('apps/web/theme-start.js','utf8') + '\n' +
  await readFile('scripts/community-start.js','utf8') + '\n';
const hint = palette.replaceAll('\r\n','\n') + `try{if(localStorage.getItem("tripmate.language")==="en"){const l=document.createElement("link");l.rel="modulepreload";l.crossOrigin="anonymous";l.href="/${dictionary.fileName}";document.head.append(l)}else if((location.pathname==="/"||location.pathname==="/auth")&&!location.search&&!location.hash&&!history.state?.key&&!localStorage.length&&!sessionStorage.length&&indexedDB.databases){indexedDB.databases().then(d=>{if(!d.length)document.documentElement.dataset.newVisitor=""}).catch(()=>{})}}catch{}`;
const hintHash = createHash('sha256').update(hint).digest('base64');
const hintPath = 'assets/language-' + createHash('sha256').update(hint).digest('hex').slice(0,16) + '.js';
if (existingPolicy) await writeFile(join(out,hintPath),hint);
const preload = existingPolicy ? `<script async src="/${hintPath}" blocking="render"></script>` : `<script>${hint}</script>`;
// Optional response from the verified candidate. Never publish the JSON,
// original WebP, a key frame, or an upload from a personal account.
let coverHint='', coverFile='';
if(!staging && process.env.TRIPMATE_COVER_FRAME){
  const frame=await readFile(process.env.TRIPMATE_COVER_FRAME);
  const first=frame.indexOf(10),last=frame.indexOf(10,first+1);
  assert(first>0 && last>first && last-first<=21);
  const header=/^sealed(?:@([12]))? (\d+)$/.exec(frame.toString('utf8',first+1,last));
  assert(header,'Expected an encrypted editorial cover from the API candidate');
  const item=JSON.parse(frame.toString('utf8',0,first)).items[Number(header[1]??0)];
  assert(item?.editorial===true && item.visibility==='public' && !item.groupId && item.kind==='photo');
  const packet=frame.subarray(last+1);
  assert(Number(header[2])===packet.length && packet.length>=64 && packet.length<=192*1024+44);
  assert(packet.toString('ascii',0,4)!=='RIFF');
  const tag=packet.subarray(0,16).toString('hex');
  coverFile='edition-'+tag+'.bin';
  await writeFile(join(out,'assets',coverFile),packet);
  coverHint=' data-tripmate-cover="'+tag+'"';
}
const guestHint = process.env.TRIPMATE_RETURNING_GUEST === 'off' ? '' : ' data-tripmate-guest="returning"';
const shell = html.replace('<head>',`<head>\n    <link rel="preconnect" href="${api}" data-tripmate-api crossorigin${guestHint}>\n    ${preload}`);
// Direct destinations never wait on sign-in styles. Firebase serves the
// static root and /auth first, ahead of the SPA fallback.
// Only the public landing page needs this cover. Put the hints after the
// viewport meta so the preload scanner uses the same width as iphone.css.
const covers = [
  ['-thumb','(max-width:480px) and (max-resolution:1.5dppx)'],
  ['-mobile','(max-width:480px) and (resolution > 1.5dppx)'],
  ['','(width > 480px)'],
].map(([size,media])=>'<link rel="preload" as="image" fetchpriority="high" href="/assets/catalog/hoi-an-evening'+size+'.webp" media="'+media+'">').join('');
const intro = await publicEntry();
const start = (await entryShell(out, shell))
  .replace('<script async src=', '<script defer src=')
  .replace('<link rel="icon"',covers+'<link rel="icon"')
  .replace('<div id="root"></div>', '<div id="root">'+intro+'</div>');
assert(start.includes(intro));
assert(start.includes(covers));
await writeFile(entry,start);
await writeFile(join(out,'auth.html'),start);
await writeFile(join(out,'workspace.html'),shell);
// Start direct links alongside the app without importing modules or reading
// account data. Keep separate sets so one page never preloads another page.
const startScript = await readFile('scripts/discovery-start.js','utf8');
const startPath = 'assets/discovery-start-'+createHash('sha256').update(startScript).digest('hex').slice(0,16)+'.js';
if (process.env.VITE_TRIPMATE_DISC === 'smart') await writeFile(join(out,startPath),startScript);
const chunks = new Map(bundle.output.filter(file => file.type === 'chunk').map(file => [file.fileName,file]));
for (const [page,feature] of [['community','Community'], ['explore','Explore'], ['place','PlaceDetail']]) {
  const route = [...chunks.values()].find(file => file.facadeModuleId?.replaceAll('\\','/').endsWith('/features/'+feature+'.tsx'));
  assert(route, 'Missing direct route '+feature);
  const modules = new Set(), sheets = new Set();
  function collect(file) {
    if (modules.has(file) || shell.includes('"/'+file+'"')) return;
    modules.add(file);
    const chunk = chunks.get(file);
    for (const style of chunk.viteMetadata?.importedCss ?? []) sheets.add(style);
    for (const dependency of chunk.imports) collect(dependency);
  }
  collect(route.fileName);
  const early = page==='explore' && process.env.VITE_TRIPMATE_DISC==='smart'
    ? '<script defer src="/'+startPath+'"></script>\n    ' : '';
  const hints = [
    ...[...modules].map(file => '<link rel="modulepreload" crossorigin href="/'+file+'">'),
    ...[...sheets].map(file => '<link rel="preload" as="style" crossorigin href="/'+file+'">'),
  ].join('\n    ');
  const entryShellHtml = page === 'community' && existingPolicy
    ? shell.replace('blocking="render"', 'blocking="render" fetchpriority="high"') : shell;
  const routeShell=page==='community' && coverHint?
    entryShellHtml.replace('data-tripmate-api crossorigin','data-tripmate-api crossorigin'+coverHint):entryShellHtml;
  const direct = routeShell.replace('<script type="module"',early+'<script type="module"');
  await writeFile(join(out,page+'.html'),direct.replace('</head>','  '+hints+'\n  </head>'));
}
for (const path of ['privacy.html','data-deletion.html','data-deletion.js']) {
  const file = join(out,path);
  await writeFile(file,(await readFile(file,'utf8')).replaceAll('https://api.heytripmate.me',api).replaceAll('https://heytripmate.me',web));
}
const config = JSON.parse(await readFile('firebase/firebase.json','utf8'));
const hosting = JSON.parse(JSON.stringify(config.hosting).replaceAll('https://api.heytripmate.me',api)
  .replaceAll('tripmate-518b6.firebaseapp.com',sdk.authDomain));
assert.equal(hosting.cleanUrls,true);
// Only Vite's content-addressed output is safe to reuse across deployments.
// Catalog, brand, routes, HTML and release metadata retain their own TTLs.
const generated = (await readdir(join(out,'assets'),{withFileTypes:true})).filter(entry=>entry.isFile() && entry.name!==coverFile);
assert(generated.length && generated.every(entry=>/-[\w-]{8,16}\.(js|css|woff2|ttf|wasm)$/.test(entry.name)));
hosting.headers.push({
  source:'/assets/*.{js,css,woff2,ttf,wasm}',
  headers:[{key:'Cache-Control',value:'public, max-age=31536000, immutable'}],
});
if(coverFile)hosting.headers.push({source:'/assets/'+coverFile,headers:[
  {key:'Content-Type',value:'application/octet-stream'},
  {key:'Cache-Control',value:'public, max-age=3600'},
]});
// These public, static entry points have no account data. Browsers must
// revalidate. Hosting can serve them at the edge between deploys.
for (const source of ['/', '/auth', '/explore', '/search', '/community']) {
  hosting.headers.push({source,headers:[
    {key:'Cache-Control',value:'public, max-age=0, s-maxage=300, must-revalidate'},
  ]});
}
// A direct post link uses the same static module graph as Community.
// Preserve the requested URL and the existing session and data gates.
const fallback = hosting.rewrites.find(rule => rule.source === '**');
assert.equal(fallback?.destination,'/index.html');
fallback.destination = '/workspace.html';
hosting.rewrites.unshift(
  {source:'/posts/*', destination:'/community.html'},
  {source:'/places/*', destination:'/place.html'},
  {source:'/search', destination:'/explore.html'},
);
const csp = hosting.headers.find(rule=>rule.source==='**').headers.find(h=>h.key==='Content-Security-Policy');
assert(csp.value.includes("script-src 'self'"));
if (existingPolicy) {
  csp.value = csp.value.replace(' https://tile.openstreetmap.org','')
    .replace(' https://valhalla1.openstreetmap.de https://photon.komoot.io','');
  // Preserve the exact staging policy, including its old language hint hash.
  if (staging) csp.value = csp.value.replace("script-src 'self'", "script-src 'self' 'sha256-FYGkxchcikg31XJxjG1c2qfgZRfMPwH0xD/E9wJaB3A='");
  const live = await fetch(web, {method:'HEAD',redirect:'error',signal:AbortSignal.timeout(15000)});
  assert(live.ok);
  assert.equal(csp.value,live.headers.get('content-security-policy'));
} else {
  csp.value=csp.value.replace("script-src 'self'",`script-src 'self' 'sha256-${hintHash}'`);
}
hosting.site = project;
hosting.public = 'public';
if (staging) hosting.headers[0].headers.push({key:'X-Robots-Tag',value:'noindex, nofollow, noarchive'});
await writeFile(join(base,'firebase.json'),JSON.stringify({hosting},null,2));
await writeFile(join(out,'robots.txt'),staging ? 'User-agent: *\nDisallow: /\n' : 'User-agent: *\nDisallow: /auth\nDisallow: /inbox\nDisallow: /settings\nDisallow: /trips/\n');
await writeFile(join(out,'release.json'),JSON.stringify({release,tier,project}));
await access(join(out,'assets/brand/approved-app-icon.png'));
assert.equal(await readFile(join(out,'licenses/refract-ui.txt'),'utf8'),
  await readFile('apps/web/public/licenses/refract-ui.txt','utf8'));
for(const name of ['coast','coffee','heritage','meal','ridge','walk'])await access(join(out,'assets/pins',name+'.svg'));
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
