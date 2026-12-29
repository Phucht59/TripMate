// Bundle the monorepo source without uploading workspace secrets, tests or fixtures.
import { rolldown } from 'rolldown';
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { isBuiltin } from 'node:module';
import assert from 'node:assert/strict';

const target = process.argv[2];
assert(['stg','prod'].includes(target));
const dest = '.local/launch/api-' + target;
const release = process.env.TRIPMATE_RELEASE ?? '';
assert.match(release, /^[0-9a-f]{40}$/);
const lock = JSON.parse(await readFile('package-lock.json','utf8'));
const dependencies = {};
for (const name of ['firebase-admin','google-auth-library','@vercel/oidc','firebase','sharp']) {
  const entry = lock.packages['services/api/node_modules/' + name] ?? lock.packages['node_modules/' + name];
  dependencies[name] = entry.version;
}
const smart=target==='prod' && process.env.TRIPMATE_DISC_RELEASE==='smart';
if(smart)Object.assign(dependencies,{'onnxruntime-node':'1.31.1','@vercel/functions':'4.0.8'});
const companion=smart && process.env.TRIPMATE_COMPANION!=='off';
const save = (file, value) => writeFile(join(dest, file), JSON.stringify(value, null, 2)+'\n');
await mkdir(join(dest, 'api'), { recursive: true });
await mkdir(join(dest,'data/world'),{recursive:true});
await copyFile('data/world/cities.bin',join(dest,'data/world/cities.bin'));
const build = await rolldown({
  input: 'services/api/index.ts', platform: 'node',
  // Cloud deployments never run the emulator pilot. Fold only those comparisons
  // and preserve runtime project validation in the Firebase and OIDC adapters.
  plugins: [{
    name: 'exclude-emulator-pilot',
    transform(code, id) {
      if (!id.replaceAll('\\', '/').includes('/services/api/src/') || !id.endsWith('.ts')) return null;
      const cloud = code.replace(/\bprocess\.env\.GCLOUD_PROJECT\s*(===|!==)\s*(['"])demo-tripmate-foundation\2/g,
        (_, operator) => operator === '===' ? 'false' : 'true');
      return cloud === code ? null : { code: cloud, map: null };
    },
  }],
  external(id) { return Object.keys(dependencies).some(n => id === n || id.startsWith(n+'/')) || id.startsWith('node:'); },
});
try {
  await build.write({file:join(dest, 'api/index.mjs'),format:'esm',codeSplitting:false,
    banner:'process.env.TRIPMATE_RELEASE = '+JSON.stringify(release)+';'+
      (target==='prod'?'process.env.TRIPMATE_PROFILE_MAP ??= "on";':'')+
      (smart?'process.env.TRIPMATE_DISC_READ ??= "on"; process.env.TRIPMATE_DISC ??= "on"; process.env.TRIPMATE_DISC_PARTITIONS = "off"; process.env.TRIPMATE_DISC_EDITION = "on"; process.env.TRIPMATE_DISC_RERANK = "on"; process.env.TRIPMATE_MANUAL_AGENDA = "on"; process.env.TRIPMATE_PLANNING = "on";'+
        (companion?' process.env.TRIPMATE_COMPANION ??= "on";':' process.env.TRIPMATE_COMPANION = "off";'):target==='prod' && process.env.TRIPMATE_DISC_RELEASE==='on'?
        'process.env.TRIPMATE_DISC_READ ??= "on";':'')});
} finally { await build.close(); }
const bundled = await readFile(join(dest, 'api/index.mjs'), 'utf8');
assert(!/demo-tripmate-foundation|@firebase\/rules-unit-testing|BEGIN PRIVATE KEY|synthetic-local-account-password|local-emulator-otp-secret/.test(bundled));
// A fresh Community read must not open hundreds of SDK files before it
// can check visibility. Keep the app-only secret check above (the SDKs
// themselves contain PEM parser literals). Resolve from the locked API
// workspace, never from a previous deployment's node_modules.
if (process.env.TRIPMATE_PACK_SDK !== 'off') {
  const entry = resolve('services/api/index.ts');
  const runtimePackages = ['sharp', 'onnxruntime-node', '@vercel/functions'];
  const external = id => isBuiltin(id) || runtimePackages.some(name => id === name || id.startsWith(name + '/'));
  const packed = await rolldown({
    input: entry, platform: 'node',
    plugins: [{
      name: 'checked-authority',
      load(id) { if (id === entry) return { code: bundled, moduleType: 'js' }; },
    }],
    external,
  });
  try {
    const { output } = await packed.generate({ format: 'esm', codeSplitting: false });
    assert.equal(output.length, 1);
    const [chunk] = output;
    assert.equal(chunk.type, 'chunk');
    assert(chunk.code.includes(release));
    assert(!/demo-tripmate-foundation|@firebase\/rules-unit-testing|BEGIN (?:RSA |EC )?PRIVATE KEY-----\s*[A-Za-z0-9+/]{32}/.test(chunk.code));
    assert([...chunk.imports, ...chunk.dynamicImports].every(external), 'Unexpected SDK dependency');
    await writeFile(join(dest, 'api/index.mjs'), chunk.code);
  } finally { await packed.close(); }
}
await save('package.json',{name:'tripmate-authority',private:true,type:'module',engines:{node:'24.x'},dependencies});
if(smart){
  const cloud='scripts/disc/cloud';
  const edition='data/discovery-v2/edition.json';
  const pack=JSON.parse(await readFile(edition,'utf8'));
  assert(pack.notes.length>0 && pack.notes.every(note=>note.status==='approved'),'Unapproved editorial notes');
  await mkdir(join(dest,'data/discovery-v2'),{recursive:true});
  await copyFile(edition,join(dest,edition));
  const lockPath=join(cloud,'package-lock.json');
  assert.deepEqual(JSON.parse(await readFile(lockPath,'utf8')).packages[''].dependencies,dependencies);
  await copyFile(lockPath,join(dest,'package-lock.json'));
  const models='.local/disc-model/dedd1e35000301332db9d8d769b3c0f9d5af72ad';
  await mkdir(join(dest,'vision'),{recursive:true});
  if(process.env.TRIPMATE_DISC_FETCH!=='build')await copyFile(join(models,'onnx/vision_model_int8.onnx'),join(dest,'vision/model.onnx'));
  await copyFile(join(models,'siglip2-dedd1e3500-int8-single-d9760b114d.npy'),join(dest,'vision/centers.npy'));
  await copyFile(join(cloud,'NOTICE.txt'),join(dest,'vision/NOTICE.txt'));
  const check=await rolldown({input:join(cloud,'check.mjs'),platform:'node',
    external:id=>id.startsWith('node:') || id==='sharp' || id==='@vercel/functions'});
  try{await check.write({file:join(dest,'check-engine.mjs'),format:'esm'});}finally{await check.close()}
}
await save('vercel.json',{framework:null, buildCommand:smart?'node check-engine.mjs':'',
  ...(smart?{functions:{'api/index.mjs':{maxDuration:60,
    includeFiles:'{data/world/cities.bin,data/discovery-v2/edition.json,vision/**,node_modules/onnxruntime-*/package.json,node_modules/onnxruntime-*/dist/**,node_modules/onnxruntime-node/bin/napi-v6/linux/x64/**,node_modules/@vercel/functions/**}',
    excludeFiles:'node_modules/onnxruntime-node/bin/napi-v6/{darwin,win32,linux/arm64}/**'}},
    crons:[{path:'/api/discovery-maintenance',schedule:'30 19 * * *'}]}:{functions:{'api/index.mjs':{includeFiles:'data/world/cities.bin'}}}),
  installCommand:smart?'ONNXRUNTIME_NODE_INSTALL=skip npm ci --omit=dev --no-audit --no-fund':'npm ci --omit=dev --no-audit --no-fund',
  rewrites:[{source:'/(.*)',destination:'/api'}]});
await writeFile(join(dest,'.vercelignore'), '.env*\nnode_modules\n*.log\n');
console.log('API bundle', target, release);
