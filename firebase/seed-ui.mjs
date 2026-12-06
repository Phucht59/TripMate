// Interactive demo identities and reviewed local catalog only.
import { readFile, stat } from 'node:fs/promises';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, writeBatch } from 'firebase/firestore';
import { publishB04 } from './publish-b04.mjs';
import { publishB11, singaporeRelease } from './publish-b11.mjs';
const projectId='demo-tripmate-foundation';
if(process.env.TRIPMATE_RUN_KIND!=='interactive-demo' || process.env.GCLOUD_PROJECT!==projectId ||
   process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080' || process.env.FIREBASE_AUTH_EMULATOR_HOST!=='127.0.0.1:9099') {
  throw new Error('Use scripts/seed.ps1 against local interactive demo only.');
}
const password='TripMateFixtureOnly-2026'; // public synthetic credential; never reuse.
const requested = process.env.TRIPMATE_CATALOG ?? 'Auto';
if (!['Auto','Fixture','Singapore','SingaporeWebV1'].includes(requested)) throw new Error('Unknown catalog selection');
const staged = await stat(singaporeRelease).then(file => file.isFile(), error => {
  if (error.code !== 'ENOENT') throw error;
  return false;
});
const webV1Bytes = requested === 'SingaporeWebV1'
  ? await readFile(new URL('../data/staged/web-v1/current.json', import.meta.url), 'utf8')
  : undefined;
const real = requested === 'SingaporeWebV1' || requested === 'Singapore' || (requested === 'Auto' && staged);
async function auth(action,email) {
  const r=await fetch(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:${action}?key=demo-key`,{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true}),signal:AbortSignal.timeout(10000)
  });
  return {ok:r.ok,data:await r.json()};
}
const ids={};
const profiles = {owner:'mira', member:'theo', other:'jun'};
for(const role of [...Object.keys(profiles),'outsider']) {
  const email=`${role}@tripmate.test`;
  let r=await auth('signUp',email);
  if(!r.ok && r.data.error?.message==='EMAIL_EXISTS') r=await auth('signInWithPassword',email);
  if(!r.ok || !r.data.localId) throw new Error(`Fixture auth failed for ${role}; no tokens printed`);
  ids[role]=r.data.localId;
}
const env=await initializeTestEnvironment({projectId,firestore:{host:'127.0.0.1',port:8080}});
try {
  await env.withSecurityRulesDisabled(async c=>{
    const db=c.firestore();
    const batch = writeBatch(db);
    for(const [role, profileId] of Object.entries(profiles)) {
      if (['disabled','disabling'].includes((await getDoc(doc(db,'members',ids[role]))).data()?.status)) continue;
      batch.set(doc(db,'members',ids[role]),{enabled:true, profileId});
      batch.set(doc(db,'shareRecipients',profileId),{uid:ids[role]});
    }
    await batch.commit();
    const release = await (real ? publishB11(db, {bytes: webV1Bytes,
      recipientDirectory: requested === 'SingaporeWebV1',
    }) : publishB04(db));
    console.log('Local catalog activated:', release);
    const ref=doc(db,'spikeTrips/trip-a');
    const old=await getDoc(ref);
    if(!old.exists()) await setDoc(ref,{ownerId:ids.owner,state:'OPEN',revision:1,title:'Synthetic city trip',lastOperationId:''});
    else if(old.data().ownerId!==ids.owner) throw new Error('Fixture identity mismatch; stop and start fresh interactive emulator.');
  });
  console.log('Seeded fictional sandbox identities. No tokens or user IDs printed.');
} finally {await env.cleanup();}
