// Bundle the monorepo source without uploading workspace secrets, tests or fixtures.
import { rolldown } from 'rolldown';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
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
const save = (file, value) => writeFile(join(dest, file), JSON.stringify(value, null, 2)+'\n');
await mkdir(join(dest, 'api'), { recursive: true });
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
      (target==='prod' && process.env.TRIPMATE_DISC_RELEASE==='on'?
        'process.env.TRIPMATE_DISC_READ ??= "on";':'')});
} finally { await build.close(); }
const bundled = await readFile(join(dest, 'api/index.mjs'), 'utf8');
assert(!/demo-tripmate-foundation|@firebase\/rules-unit-testing|BEGIN PRIVATE KEY|synthetic-local-account-password|local-emulator-otp-secret/.test(bundled));
await save('package.json',{name:'tripmate-authority',private:true,type:'module',engines:{node:'24.x'},dependencies});
await save('vercel.json',{framework:null, buildCommand:'', installCommand:'npm ci --omit=dev --no-audit --no-fund',
  rewrites:[{source:'/(.*)',destination:'/api'}]});
await writeFile(join(dest,'.vercelignore'), '.env*\nnode_modules\n*.log\n');
console.log('API bundle', target, release);
