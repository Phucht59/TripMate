import { randomUUID } from 'node:crypto';
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createAuthority } from '../index.ts';
import { getFirebaseAdmin, usesFirebaseEmulators } from '../lib/firebase-admin.mjs';

const key = () => randomUUID().replaceAll('-', '').slice(0, 20);
const apps: FirebaseApp[] = [];

async function traveler() {
  const { db, auth, projectId } = getFirebaseAdmin();
  const name = 'calendar' + key(), email = name + '@example.test', password = 'local-test-journey';
  const { uid } = await auth.createUser({ email, password, emailVerified: true });
  await db.doc('members/' + uid).create({ enabled: true, status: 'active' });
  const app = initializeApp({ projectId, apiKey: 'emulator-only' }, name);
  apps.push(app);
  const service = getAuth(app);
  connectAuthEmulator(service, 'http://' + process.env.FIREBASE_AUTH_EMULATOR_HOST, { disableWarnings: true });
  const { user } = await signInWithEmailAndPassword(service, email, password);
  return { uid, token: await user.getIdToken() };
}

describe.skipIf(!usesFirebaseEmulators())('Today directory for old itineraries',()=>{
  const app=createAuthority();
  let owner:Awaited<ReturnType<typeof traveler>>, other:typeof owner;
  beforeAll(async()=>{
    vi.stubEnv('TRIPMATE_TODAY_INDEX','on');
    [owner,other]=await Promise.all([traveler(),traveler()]);
  },30_000);
  afterAll(async()=>{
    vi.unstubAllEnvs();
    await Promise.all(apps.map(client=>deleteApp(client)));
  });

  it('finds an active trip beyond three pages, skips revoked entries and keeps normal paging stable', async()=>{
    const {db}=getFirebaseAdmin();
    const day='2026-12-28', prefix=key();
    const pointer=(id:string)=>db.doc('beta2Accounts/'+owner.uid+'/trips/'+id);
    const trip=(n:number)=>prefix+'-'+String(n).padStart(3,'0');
    const batch=db.batch();
    for(let i=0;i<78;i++){
      const id=trip(i);
      const date=i<68?'2024-01-01':day;
      const root=db.doc('beta2Trips/'+id);
      const hidden=i>=68 && i!==70;
      batch.create(pointer(id),{id,...(i===77 && {fromDay:day,throughDay:day})});
      batch.create(root,{id,ownerUid:hidden?other.uid:owner.uid,startDate:date,endDate:date,
        title:hidden?'Private journey':'Open journey',destination:'Đà Lạt',timezone:'Asia/Ho_Chi_Minh',state:'OPEN',revision:1});
      batch.create(root.collection('plans').doc('current'),{revision:1,activities:[]});
      if(hidden)batch.create(root.collection('grants').doc(owner.uid),
        {state:i===69?'ACTIVE':'REVOKED',role:i===69?'VIEWER':'COMPANION'});
    }
    await batch.commit();
    const page=async(query='')=>{
      const response=await app.request('/v1/trips'+query,{headers:{authorization:'Bearer '+owner.token}});
      expect(response.status,await response.clone().text()).toBe(200);
      const data=await response.json();
      expect(JSON.stringify(data)).not.toMatch(/Private journey|fromDay|throughDay/);
      return data;
    };
    const today='?today='+day;
    const normal=await page();
    const first=await page(today);
    expect(first.nextCursor).toBe(normal.nextCursor);
    expect(first.items).toHaveLength(20);
    const second=await page(today+'&cursor='+first.nextCursor);
    expect(second.items).toHaveLength(21);
    expect(second.items.at(-1)).toMatchObject({id:trip(70),role:'OWNER',available:true});
    await page(today+'&cursor='+second.nextCursor);
    expect((await page(today)).items.at(-1).id).toBe(trip(70));
    expect((await pointer(trip(69)).get()).data()).toEqual({id:trip(69)});
    expect((await pointer(trip(68)).get()).data()).toEqual({id:trip(68)});
    expect((await pointer(trip(70)).get()).data()).toMatchObject({fromDay:day,throughDay:day});
    expect((await page()).items).toEqual(normal.items);
  },30_000);
});
