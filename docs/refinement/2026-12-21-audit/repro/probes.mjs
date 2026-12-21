import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { getFirebaseAdmin, usesFirebaseEmulators } from '../../services/api/lib/firebase-admin.mjs';
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');

assert(usesFirebaseEmulators() && process.env.GCLOUD_PROJECT === 'demo-tripmate-foundation', 'Use the local TripMate Auth and Firestore emulators.');
await import('../../services/api/stage-vercel-workers.mjs');
const { createAuthority } = await import('../../services/api/index.ts');
const { auth, db } = getFirebaseAdmin();
const app = createAuthority();
const password = process.env.TRIPMATE_AUDIT_EXISTING_PASSWORD ?? randomBytes(15).toString('base64url');
const marker = db.doc('beta2Demo/seed');
const operation = tag => createHash('sha256').update(`beta2-demo:${tag}`).digest('hex').slice(0, 20);

async function demoActor(role, displayName) {
  const uid = `beta2-demo-${role}`;
  const email = `${role}@tripmate.example.test`;
  const profile = { handle: `demo-${role}`, displayName, tastes: ['Văn hóa', 'Cà phê', 'Thiên nhiên'] };
  try {
    const existing = await auth.getUser(uid);
    assert.equal(existing.email, email);
    if (!process.env.TRIPMATE_AUDIT_EXISTING_PASSWORD) await auth.updateUser(uid, { password, emailVerified: true });
  } catch (error) {
    if (error.code !== 'auth/user-not-found') throw error;
    await auth.createUser({ uid, email, password, emailVerified: true });
  }
  await db.doc(`members/${uid}`).set({ enabled: true, status: 'active' });
  const response = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=emulator-only`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  assert(response.ok, `Emulator sign-in failed for ${role}.`);
  const { idToken } = await response.json();
  const call = async (path, body, method = body ? 'POST' : 'GET') => {
    const result = await app.request(path, {
      method, headers: { authorization: `Bearer ${idToken}`, 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    });
    const data = await result.json();
    if(!result.ok) return {failed:result.status,code:data.error?.code ?? data.code};
    assert(result.ok, `${role} ${method} ${path} failed (${result.status}) ${JSON.stringify(data)}`);
    return data;
  };
  await call('/v1/account/onboarding', profile);
  return { uid, email, handle: profile.handle, call };
}

const owner=await demoActor('lead','Người tổ chức');
const partner=await demoActor('friend','Bạn A');
const other=await demoActor('zzlast','Bạn B');
let seq=0;
const op=()=>operation(String(++seq));
async function create(dates={}) {
 const r=await owner.call('/v1/trips',{operationId:op(),title:'Hội An',destination:'Hội An',timezone:'Asia/Ho_Chi_Minh',startDate:null,endDate:null,savedPlaceIds:[],...dates});
 assert.ok(r.id); return '/v1/trips/'+r.id;
}
async function join(base, person, role='COMPANION'){
 const i=await owner.call(base+'/invites',{operationId:op(),handle:person.handle,role});
 assert.ok(i.id,JSON.stringify(i));
 assert.ok((await person.call('/v1/invites/'+i.id+'/accept',{})).id);
}
async function change(base,person,role=null){
 assert.ok((await owner.call(base+'/members/'+person.uid,{role},'PUT')).ok);
}
const revision=async base=>(await owner.call(base)).trip.revision;
async function spend(base,actor,amount=200000){
 return actor.call(base+'/expenses',{operationId:op(),baseRevision:await revision(base),originalAmount:amount,currency:'VND',category:'Lưu trú',visibility:'shared',note:'Kiểm thử',splitWith:[]});
}
async function summary(base){
 const [o,m]=await Promise.all([owner.call(base+'/expenses/overview'),owner.call(base+'/members')]);
 return {group:m.items.length,ledger:o.members.length,total:o.sharedActual.VND??0,transfers:o.split.length,amount:o.split[0]?.minorAmount??0,unknown:o.split.filter(s=>!o.members.some(u=>u.uid===s.from)||!o.members.some(u=>u.uid===s.to)).length};
}
function record(test,data){console.log('OBS',test,JSON.stringify(data))}
const base=await create();
await join(base,partner);
assert.ok((await spend(base,owner)).id);
record('two-people',await summary(base));
await change(base,partner);
record('removed',await summary(base));
await join(base,other);
record('new-person',await summary(base));
await join(base,partner);
record('returned',await summary(base));
for(const user of [partner,owner]){
 const mark=user===owner?'audit-own':'audit-companion';
 const saved=await user.call(base+'/apply',{action:'reminder',operationId:op(),baseRevision:await revision(base),change:{kind:'add',text:mark}});
 const priv=await user.call(base+'/private');
 const {exportGroups}=await import('@tripmate/api-contract/social');
 const groups={};
 for(const group of exportGroups)groups[group]=await user.call('/v1/account/export?group='+group);
 record(mark,{saved:saved.status,personal:priv.reminders.length,otherLeak:JSON.stringify(groups).includes(user===owner?'audit-companion':'audit-own'),exported:JSON.stringify(groups).includes(mark),groups:Object.keys(groups).length,failed:Object.values(groups).filter(g=>g.failed).length,more:Object.values(groups).some(g=>g.nextCursor)});
}
const churn=await create();
for(let i=0;i<20;i++){
 const a=await demoActor('person'+String(i).padStart(2,'0'),'Bạn '+i);
 await join(churn,a);await change(churn,a);
 if(i===18){
   await join(churn,other);record('after-19-revoked',await summary(churn));
 }
}
record('after-20-revoked',await summary(churn));
const spendByOther=await spend(churn,other);
record('active-companion-write',spendByOther.failed?spendByOther:{saved:true});
const ownerSpend=await spend(churn,owner);
record('owner-default-share',{saved:!!ownerSpend.id,...await summary(churn)});
const dated=await create({startDate:'2026-12-20',endDate:'2026-12-23'});
const stop=async (path,date,id)=>owner.call(path+'/apply',{action:'save-stop',operationId:op(),baseRevision:await revision(path),stopId:id,fields:{title:'Đi dạo',placeId:null,date,dayIndex:null,time:'09:00',sharedNote:''},privateNote:''});
const dates=async(path,startDate,endDate)=>owner.call(path+'/apply',{action:'dates',operationId:op(),baseRevision:await revision(path),startDate,endDate});
const act=await stop(dated,'2026-12-22','walk');assert.equal(act.status,'confirmed');
const changed=await dates(dated,'2026-12-20',null);
const plan=await owner.call(dated);
record('clear-end-date',{changed:changed.status,start:plan.trip.startDate,end:plan.trip.endDate,activity:plan.activities[0]?.date});
const long=await create({startDate:'2027-01-01',endDate:'2028-01-01'});
const added=await stop(long,'2028-01-01','day366');
const moved=await dates(long,'2027-01-02','2028-01-02');
record('day-366',{added:added.status,moved:moved.status??moved.failed,issue:moved.code,after:(await owner.call(long)).activities[0]?.date});
process.exit(0);
