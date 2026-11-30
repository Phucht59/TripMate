// Synthetic interactive seed only. Never call real auth, never clear data.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { publishB04 } from './publish-b04.mjs';
const projectId='demo-tripmate-foundation';
if(process.env.TRIPMATE_RUN_KIND!=='interactive-demo' || process.env.GCLOUD_PROJECT!==projectId ||
   process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080' || process.env.FIREBASE_AUTH_EMULATOR_HOST!=='127.0.0.1:9099') {
  throw new Error('Use scripts/seed.ps1 against local interactive demo only.');
}
const password='TripMateFixtureOnly-2026'; // public synthetic credential; never reuse.
async function auth(action,email) {
  const r=await fetch(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:${action}?key=demo-key`,{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true}),signal:AbortSignal.timeout(10000)
  });
  return {ok:r.ok,data:await r.json()};
}
const ids={};
for(const role of ['owner','member','outsider']) {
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
    for(const role of ['owner','member']) await setDoc(doc(db,`members/${ids[role]}`),{enabled:true, profileId: role === 'owner' ? 'mira' : 'theo'});
    await publishB04(db);
    const ref=doc(db,'spikeTrips/trip-a');
    const old=await getDoc(ref);
    if(!old.exists()) await setDoc(ref,{ownerId:ids.owner,state:'OPEN',revision:1,title:'Synthetic city trip',lastOperationId:''});
    else if(old.data().ownerId!==ids.owner) throw new Error('Fixture identity mismatch; stop and start fresh interactive emulator.');
  });
  console.log('Seeded fictional owner/member/outsider. No tokens or user IDs printed.');
} finally {await env.cleanup();}
