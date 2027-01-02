import { Transaction } from 'firebase-admin/firestore';
import { createHash, generateKeyPairSync, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { initializeApp, deleteApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { collection, connectFirestoreEmulator, doc, getDocsFromServer, getDocFromServer, getFirestore, setDoc } from 'firebase/firestore';
import { getFirebaseAdmin, usesFirebaseEmulators } from '../lib/firebase-admin.mjs';
import { createAuthOtpHandler } from '../lib/service.mjs';
import {grantSnapshot} from '../src/trip-access.ts';
import { createAuthority } from '../index.ts';

const tripId = `beta2-test-${randomUUID()}`;
const clients: FirebaseApp[] = [];
type Client = Awaited<ReturnType<typeof actor>>;

async function actor(name: string, emailVerified = true) {
  const admin = getFirebaseAdmin();
  const email = `${name}-${tripId}@example.test`;
  const password = 'synthetic-local-account-password';
  const record = await admin.auth.createUser({ email, password, emailVerified });
  await admin.db.doc(`members/${record.uid}`).set({ enabled: true, status: 'active' });
  const app = initializeApp({ projectId: admin.projectId, apiKey: 'emulator-only' }, name + tripId);
  clients.push(app);
  const auth = getAuth(app);
  connectAuthEmulator(auth, `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`, { disableWarnings: true });
  const { user } = await signInWithEmailAndPassword(auth, email, password);
  const store = getFirestore(app);
  const [host, port] = process.env.FIRESTORE_EMULATOR_HOST!.split(':');
  connectFirestoreEmulator(store, host, Number(port));
  return { uid: record.uid, store, token: await user.getIdToken() };
}

describe.skipIf(!usesFirebaseEmulators())('Trip plan access on Auth and Firestore Emulators', () => {
  const app = createAuthority();
  const path = `beta2Trips/${tripId}`;
  const request = (subject: Client) => app.request(`/v1/trips/${tripId}`, {
    headers: { authorization: `Bearer ${subject.token}` },
  });
  let owner: Client;
  let reader: Client;
  let outsider: Client;
  let unverified: Client;
  const activity = { id: 'stop', title: 'Hội An', date: null, time: null, placeId: null };

  beforeAll(async () => {
    [owner, reader, outsider, unverified] = await Promise.all([
      actor('owner'), actor('reader'), actor('outsider'), actor('pending', false),
    ]);
    const admin = getFirebaseAdmin();
    const trip = { title: 'Hội An', destination: 'Hội An', timezone: 'Asia/Ho_Chi_Minh',
      revision: 1, state: 'OPEN', startDate: null, endDate: null, ownerUid: owner.uid };
    await Promise.all([
      admin.db.doc(path).set(trip),
      admin.db.doc(`${path}/plans/current`).set({ revision: 1, activities: [{ ...activity, sharedNote: 'Meet at the entrance' }] }),
      admin.db.doc(`${path}/projections/current`).set({
        revision: 1, activities: [activity],
        trip: { title: 'Hội An', destination: 'Hội An', timezone: 'Asia/Ho_Chi_Minh',
          revision: 1, state: 'OPEN', startDate: null, endDate: null },
      }),
      admin.db.doc(`${path}/private/${reader.uid}`).set({ ownerUid: reader.uid, note: 'personal marker' }),
      admin.db.doc(`${path}/grants/${unverified.uid}`).set({ role: 'EDITOR', state: 'ACTIVE', expiresAt: null }),
    ]);
  }, 30_000);

  afterAll(async () => { await Promise.all(clients.map(client => deleteApp(client))); });

  it('accepts one reordered local addition to a public single-stop post and rechecks the source',async()=>{
    const host=await actor('pair-host'),guest=await actor('pair-reader');
    const id=()=>randomUUID().replaceAll('-','').slice(0,20);
    const store=getFirebaseAdmin().db;
    const source=store.doc('beta2Posts/'+id());
    await source.set({uid:host.uid,kind:'status',visibility:'public',createdAt:Date.now(),
      body:'Hồ Xuân Hương',mediaIds:[],placeIds:['da-lat']});
    const viaPost=(extra:string,places=[extra,'da-lat'])=>app.request('/v1/trips',{
      method:'POST',headers:{authorization:'Bearer '+guest.token,'content-type':'application/json'},
      body:JSON.stringify({operationId:id(),title:'Một ngày ở Đà Lạt',destination:'Đà Lạt',timezone:'Asia/Ho_Chi_Minh',
        startDate:null,endDate:null,savedPlaceIds:[],postPlaces:{postId:source.id,placeIds:places,addedPlaceId:extra},
        savedSchedule:places.map(placeId=>({placeId,day:1}))}),
    });
    // A member record without an active public profile is not an author.
    expect((await viaPost('vn-thuy-ta')).status).toBe(404);
    await store.doc('beta2Accounts/'+host.uid).set({displayName:'Mây',handle:'may'+id().slice(0,9)});
    expect((await viaPost('hoi-an')).status).toBe(404);
    expect((await viaPost('vn-thuy-ta',['vn-thuy-ta','vn-banh-can-tang-bat-ho'])).status).toBe(404);
    const created=await viaPost('vn-thuy-ta');
    expect(created.status,await created.clone().text()).toBe(200);
    const {id:trip}=await created.json();
    const plan=await store.doc('beta2Trips/'+trip+'/plans/current').get();
    expect(plan.get('activities').map((a:{placeId:string})=>a.placeId)).toEqual(['vn-thuy-ta','da-lat']);
    expect((await source.get()).get('placeIds')).toEqual(['da-lat']);
    await source.update({withdrawn:true});
    expect((await viaPost('vn-thuy-ta')).status).toBe(404);
    await source.delete();
  });

  it('lists a flexible trip without reading its plan until the card is stale, and always uses the viewer projection', async () => {
    const traveler = await actor('trip-card');
    const headers = {authorization:'Bearer '+traveler.token,'content-type':'application/json'};
    const post = (path:string, body:object) => app.request('/v1/trips'+path, {
      method:'POST', headers, body:JSON.stringify({operationId:randomUUID().replaceAll('-','').slice(0,20),...body}),
    });
    const created = await post('', {title:'Chưa chốt ngày về',destination:'Hội An',timezone:'Asia/Ho_Chi_Minh',
      startDate:'2027-04-10',endDate:null,savedPlaceIds:[]});
    expect(created.status).toBe(200);
    const {id} = await created.json();
    const root = getFirebaseAdmin().db.doc('beta2Trips/'+id);
    const plan = root.collection('plans').doc('current');
    const projection = root.collection('projections').doc('current');
    const reads = vi.spyOn(Transaction.prototype,'getAll');
    const card = async () => {
      reads.mockClear();
      const response = await app.request('/v1/trips',{headers});
      expect(response.status).toBe(200);
      const {items} = await response.json();
      expect(items).toHaveLength(1);
      return items[0];
    };
    const readPaths = () => reads.mock.calls.flat().map(ref=>'path' in ref ? ref.path : '');
    try {
      expect((await card()).trip.endDate).toBeNull();
      expect(readPaths()).not.toContain(plan.path);
      const save = await post('/'+id+'/apply',{action:'save-stop',stopId:'bridge',baseRevision:1,privateNote:'',
        fields:{title:'Chùa Cầu',time:'09:00',date:'2027-04-13',dayIndex:null,placeId:null,sharedNote:''}});
      expect(save.status).toBe(200);
      const current = await card();
      expect(current).toMatchObject({role:'OWNER',trip:{endDate:'2027-04-13',automaticEnd:true,revision:2}});
      expect(current.trip).not.toHaveProperty('scheduleWindow');
      expect(readPaths()).not.toContain(plan.path);
      expect((await root.get()).get('endDate')).toBeNull();
      for (const scheduleWindow of [null,{revision:1,throughDay:'2027-04-20'}]) {
        await root.update({scheduleWindow});
        expect(await card()).toEqual(current);
        expect(readPaths()).toContain(plan.path);
      }
      await root.update({ownerUid:owner.uid,scheduleWindow:{revision:2,throughDay:'2027-04-20'}});
      await root.collection('grants').doc(traveler.uid).set({role:'VIEWER',state:'ACTIVE',expiresAt:null});
      expect(await card()).toEqual({...current,role:'VIEWER'});
      expect(readPaths()).toContain(projection.path);
      expect(readPaths()).not.toContain(plan.path);
    } finally {
      reads.mockRestore();
    }
  }, 30_000);

  it('reads private notes only for personal actions and keeps the retired ID guard',async()=>{
    const key=()=>randomUUID().replaceAll('-','').slice(0,20);
    const post=(path:string,body:object)=>app.request('/v1/'+path,{
      method:'POST',headers:{authorization:'Bearer '+owner.token,'content-type':'application/json'},
      body:JSON.stringify({operationId:key(),...body}),
    });
    const created=await post('trips',{title:'Đổi giờ',destination:'Đà Lạt',timezone:'Asia/Ho_Chi_Minh',
      startDate:null,endDate:null,savedPlaceIds:[]});
    expect(created.status).toBe(200);
    const {id}=await created.json();
    const mine=getFirebaseAdmin().db.doc('beta2Trips/'+id+'/private/'+owner.uid);
    const apply=(baseRevision:number,body:object)=>post('trips/'+id+'/apply',{baseRevision,...body});
    const stopId='lake';
    const save={action:'save-stop',stopId,privateNote:'Ghi chú riêng',
      fields:{title:'Bên hồ',time:'07:00',date:null,dayIndex:1,placeId:'da-lat',sharedNote:''}};
    const lock={action:'set-time-lock',stopId,locked:true};
    const get=vi.spyOn(Transaction.prototype,'get');
    const all=vi.spyOn(Transaction.prototype,'getAll');
    const reads=()=>[...get.mock.calls,...all.mock.calls].flat().some(ref=>'path' in ref && ref.path===mine.path);
    const reset=()=>{get.mockClear();all.mockClear();};
    const previous=process.env.TRIPMATE_SCOPED_PLAN_READS;
    try{
      process.env.TRIPMATE_SCOPED_PLAN_READS='on';
      expect((await apply(1,save)).status).toBe(200);
      expect(reads()).toBe(true);
      reset();
      const initial=await mine.get();
      expect((await apply(2,lock)).status).toBe(200);
      expect(reads()).toBe(false);
      process.env.TRIPMATE_SCOPED_PLAN_READS='off';
      expect((await apply(3,{...lock,locked:false})).status).toBe(200);
      expect(reads()).toBe(true);
      process.env.TRIPMATE_SCOPED_PLAN_READS='on';
      reset();
      expect((await apply(4,{action:'remove-stop',stopId})).status).toBe(200);
      expect(reads()).toBe(false);
      const rejected=await apply(5,{...save,privateNote:''});
      expect(rejected.status).toBe(409);
      expect(await rejected.json()).toMatchObject({code:'stop-removed'});
      expect((await mine.get()).updateTime).toEqual(initial.updateTime);
      expect((await mine.get()).data()?.stopNotes).toEqual({lake:save.privateNote});
    }finally{
      get.mockRestore();
      all.mockRestore();
      if(previous===undefined)delete process.env.TRIPMATE_SCOPED_PLAN_READS;
      else process.env.TRIPMATE_SCOPED_PLAN_READS=previous;
    }
  });

  it('skips only unchanged private stop notes and still commits the shared edit and receipt',async()=>{
    const key=()=>randomUUID().replaceAll('-','').slice(0,20);
    const post=(path:string,body:object)=>app.request('/v1/'+path,{
      method:'POST',headers:{authorization:'Bearer '+owner.token,'content-type':'application/json'},
      body:JSON.stringify({operationId:key(),...body}),
    });
    const created=await post('trips',{title:'Một ngày ở hồ',destination:'Đà Lạt',timezone:'Asia/Ho_Chi_Minh',
      startDate:null,endDate:null,savedPlaceIds:[]});
    expect(created.status).toBe(200);
    const {id}=await created.json();
    const root=getFirebaseAdmin().db.doc('beta2Trips/'+id);
    const mine=root.collection('private').doc(owner.uid);
    const other=root.collection('private').doc(reader.uid);
    const note='Hẹn riêng';
    const fields={title:'Dạo quanh hồ',time:'07:00',date:null,dayIndex:1,placeId:'da-lat',sharedNote:''};
    const send=async(baseRevision:number,privateNote:string,operationId=key(),status=200)=>{
      const r=await post('trips/'+id+'/apply',{action:'save-stop',operationId,baseRevision,stopId:'lake',
        fields:{...fields,sharedNote:'Lần '+baseRevision},privateNote});
      expect(r.status).toBe(status);
      return r.json();
    };
    const read=async()=> (await app.request('/v1/trips/'+id+'/private',{
      headers:{authorization:'Bearer '+owner.token},
    })).json();
    // The emulator can preserve updateTime for an identical set. Inspect
    // attempted writes as well as the state returned by committed reads.
    const writes=vi.spyOn(Transaction.prototype,'set');
    const count=()=>writes.mock.calls.filter(([ref])=>ref.path===mine.path).length;
    const previous=process.env.TRIPMATE_SKIP_UNCHANGED_NOTES;
    try{
      process.env.TRIPMATE_SKIP_UNCHANGED_NOTES='on';
      await send(1,'');
      expect(count()).toBe(1);
      expect((await mine.get()).data()).toMatchObject({ownerUid:owner.uid,stopNotes:{}});
      const marker={id:key(),text:'Nhớ mang áo',done:false};
      await mine.update({reminders:[marker],stopNotes:{elsewhere:'Nơi khác'}});
      await other.create({ownerUid:reader.uid,stopNotes:{lake:'Của bạn'}});
      const initial=await mine.get();
      await send(2,'');
      expect(count()).toBe(1);
      expect((await mine.get()).updateTime).toEqual(initial.updateTime);
      const op=key();
      const saved=await send(3,note,op);
      const withNote=await mine.get();
      expect(withNote.data()?.stopNotes).toEqual({elsewhere:'Nơi khác',lake:note});
      expect(count()).toBe(2);
      await send(4,note);
      expect(count()).toBe(2);
      expect((await mine.get()).updateTime).toEqual(withNote.updateTime);
      const plan=(await root.collection('plans').doc('current').get()).data();
      expect(plan).toMatchObject({revision:5,activities:[{id:'lake',sharedNote:'Lần 4'}]});
      expect(JSON.stringify(plan)).not.toContain(note);
      await send(4,'',key(),409);
      expect((await mine.get()).updateTime).toEqual(withNote.updateTime);
      await send(5,'');
      const cleared=await mine.get();
      expect(await send(3,note,op)).toEqual(saved);
      expect(await read()).toMatchObject({reminders:[marker]});
      expect((await read()).stopNotes).toEqual({elsewhere:'Nơi khác'});
      expect((await mine.get()).updateTime).toEqual(cleared.updateTime);
      expect((await other.get()).data()?.stopNotes).toEqual({lake:'Của bạn'});
      expect(count()).toBe(3);
      process.env.TRIPMATE_SKIP_UNCHANGED_NOTES='off';
      await send(6,'');
      const rollback=await mine.get();
      expect(count()).toBe(4);
      expect(rollback.data()).toEqual(cleared.data());
    }finally{
      writes.mockRestore();
      if(previous===undefined)delete process.env.TRIPMATE_SKIP_UNCHANGED_NOTES;
      else process.env.TRIPMATE_SKIP_UNCHANGED_NOTES=previous;
    }
  });

  it('keeps a skipped stop private, bound to the local day and separate from visits',async()=>{
    let instant=Date.parse('2026-12-25T17:01:00Z');
    const api=createAuthority({visitClock:()=>instant});
    const key=()=>randomUUID().replaceAll('-','').slice(0,20);
    const send=(url:string,body?:object)=>api.request(url,{
      method:body?'POST':'GET',headers:{'content-type':'application/json',authorization:'Bearer '+owner.token},
      body:body && JSON.stringify({operationId:key(),...body}),
    });
    const date='2026-12-26', stopId='lake';
    const created=await send('/v1/trips',{title:'Đà Lạt',destination:'Đà Lạt',timezone:'Asia/Ho_Chi_Minh',
      startDate:date,endDate:date,savedPlaceIds:[]});
    expect(created.status).toBe(200);
    const path='/v1/trips/'+(await created.json()).id;
    const personal=async()=> (await send(path+'/private')).json();
    const apply=(body:object)=>send(path+'/apply',{baseRevision:2,...body});
    const save={action:'save-stop',stopId,privateNote:'Ghi chú',fields:{title:'Đi bộ',date,time:'08:00',
      dayIndex:null,placeId:'da-lat',sharedNote:''}};
    expect((await apply({...save,baseRevision:1})).status).toBe(200);
    const skip={action:'skip-today',stopId,date,operationId:key()};
    expect((await apply({...skip,date:'2026-12-25'})).status).toBe(422);
    expect((await apply(skip)).status).toBe(200);
    expect((await apply(skip)).status).toBe(200);
    expect((await apply({...skip,operationId:key()})).status).toBe(409);
    expect((await apply({action:'check-in',stopId})).status).toBe(409);
    expect((await apply({...save,privateNote:'Đi lúc 8 giờ'})).status).toBe(200);
    expect(await personal()).toMatchObject({visited:[],skipped:[{date,stopId,operationId:skip.operationId}],stopNotes:{lake:'Đi lúc 8 giờ'}});
    const undo={action:'skip-today',stopId,date,undoOf:skip.operationId,baseRevision:3};
    expect((await apply({...undo,undoOf:key()})).status).toBe(409);
    const previous=process.env.TRIPMATE_SKIP_TODAY;
    try {
      process.env.TRIPMATE_SKIP_TODAY='off';
      expect((await apply(undo)).status).toBe(200);
      expect((await apply({...skip,operationId:key(),baseRevision:3})).status).toBe(409);
    } finally {
      if(previous===undefined)delete process.env.TRIPMATE_SKIP_TODAY;
      else process.env.TRIPMATE_SKIP_TODAY=previous;
    }
    instant=Date.parse('2026-12-26T17:01:00Z');
    expect((await apply({...skip,operationId:key(),baseRevision:3})).status).toBe(422);
    expect(await personal()).toMatchObject({visited:[],skipped:[]});
    const shared=await (await send(path)).json();
    expect(shared.trip.revision).toBe(3);
    expect(JSON.stringify(shared)).not.toContain(skip.operationId);
  });

  it('protects appointments, restores route slots once and never rolls back a later edit',async()=>{
    const post=(url:string,body:object)=>app.request(url,{
      method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+owner.token},
      body:JSON.stringify({operationId:randomUUID().replaceAll('-','').slice(0,20),...body}),
    });
    const created=await post('/v1/trips',{title:'Vé',destination:'Huế',timezone:'Asia/Ho_Chi_Minh',
      startDate:null,endDate:null,savedPlaceIds:[]});
    const url='/v1/trips/'+(await created.json()).id;
    const read=async()=> (await app.request(url,{headers:{authorization:'Bearer '+owner.token}})).json();
    const apply=(baseRevision:number,body:object)=>post(url+'/apply',{baseRevision,...body});
    const save=(stopId:string,time:string|null,fields={})=>({action:'save-stop',stopId,privateNote:'private',
      fields:{title:stopId,time,date:null,dayIndex:1,placeId:null,sharedNote:'',...fields}});
    const lock={action:'set-time-lock',stopId:'ticket',locked:true};
    expect((await apply(1,save('ticket',null))).status).toBe(200);
    expect((await apply(2,lock)).status).toBe(422);
    expect((await apply(2,save('ticket','08:00'))).status).toBe(200);
    expect((await apply(3,save('coffee','09:00'))).status).toBe(200);
    expect((await apply(4,save('walk',null))).status).toBe(200);
    expect((await apply(5,{action:'set-transport',stopId:'coffee',arrival:{from:'ticket',mode:'pedestrian'}})).status).toBe(200);
    const op={...lock,operationId:randomUUID().replaceAll('-','').slice(0,20)};
    for(let i=0;i<2;i++)expect((await apply(6,op)).status).toBe(200);
    const order={action:'reorder-day',stopIds:['ticket','walk','coffee'],times:['08:00','09:30','11:00']};
    for(const edit of [save('ticket','08:10',{timeLocked:false}),save('ticket','08:00',{visit:{minutes:40}}),
      save('ticket','08:00',{dayIndex:2}),save('ticket',null,{dayIndex:null}),
      {action:'remove-stop',stopId:'ticket'}, {...order,times:['08:10','09:30','11:00']},
      {action:'dates',startDate:'2026-12-26',endDate:null},
      {action:'dates',startDate:null,endDate:null,timezone:'Asia/Tokyo'}]){
      const reply=await apply(7,edit);
      expect(reply.status).toBe(409);
      expect(await reply.json()).toMatchObject({code:'stop-time-locked'});
    }
    expect((await apply(7,save('ticket','08:00',{sharedNote:'Cổng A'}))).status).toBe(200);
    const before=await read();
    expect(before.activities[0]).toMatchObject({timeLocked:true,sharedNote:'Cổng A'});
    expect((await apply(8,order)).status).toBe(200);
    expect((await read()).undoOrderFrom).toBe('ticket');
    const undo={action:'undo-order',operationId:randomUUID().replaceAll('-','').slice(0,20)};
    for(let i=0;i<2;i++)expect((await apply(9,undo)).status).toBe(200);
    const restored=await read();
    expect(restored.undoOrderFrom).toBeUndefined();
    expect(restored.activities).toMatchObject(before.activities);
    expect(restored.activities[2].arrival).toBeUndefined();
    expect(restored.activities[2].previousSlot.time).toBe('09:30');
    expect((await apply(10,order)).status).toBe(200);
    expect((await apply(11,save('walk','09:45'))).status).toBe(200);
    for(const base of [11,12])expect((await apply(base,{action:'undo-order'})).status).toBe(409);
    expect((await read()).activities[1].time).toBe('09:45');
    vi.stubEnv('TRIPMATE_TIME_LOCKS','off');
    vi.stubEnv('TRIPMATE_ORDER_UNDO','off');
    try{
      expect((await apply(12,save('ticket','07:30'))).status).toBe(409);
      expect((await apply(12,{...lock,locked:false})).status).toBe(200);
      expect((await apply(13,lock)).status).toBe(409);
      expect((await apply(13,order)).status).toBe(200);
      expect((await read()).undoOrderFrom).toBeUndefined();
    }finally{vi.unstubAllEnvs()}
    const roleRef=getFirebaseAdmin().db.doc('beta2Trips/'+url.split('/').at(-1)+'/grants/'+reader.uid);
    for(const role of ['COMPANION','VIEWER']){
      await roleRef.set({role,state:'ACTIVE',expiresAt:null});
      const denied=await app.request(url+'/apply',{method:'POST',
        headers:{'content-type':'application/json',authorization:'Bearer '+reader.token},
        body:JSON.stringify({...lock,baseRevision:14,operationId:randomUUID().replaceAll('-','').slice(0,20)}),
      });
      expect(denied.status).toBe(403);
    }
    expect((await apply(14,save('ticket','07:30'))).status).toBe(200);
  });

  it('arranges whole days and copies only planning fields to fresh relative slots',async()=>{
    const headers={'content-type':'application/json',authorization:'Bearer '+owner.token};
    const post=async(url:string,body:object,status=200)=>{
      const result=await app.request(url,{method:'POST',headers,
        body:JSON.stringify({operationId:randomUUID().replaceAll('-','').slice(0,20),...body})});
      expect(result.status).toBe(status);
      return result.json();
    };
    const path='/v1/trips/'+(await post('/v1/trips',{title:'Weekend',destination:'Huế',timezone:'Asia/Ho_Chi_Minh',
      startDate:null,endDate:null,savedPlaceIds:[]})).id;
    const read=async()=> (await app.request(path,{headers})).json();
    const apply=(baseRevision:number,body:object,status=200)=>post(path+'/apply',{baseRevision,...body},status);
    const save=(stopId:string,time:string|null)=>({action:'save-stop',stopId,privateNote:'private',
      fields:{title:stopId,time,date:null,dayIndex:1,placeId:null,location:'Huế',sharedNote:'meeting',priority:stopId==='b',
        visit:{minutes:30,windows:[{open:'08:00',close:'17:00'}]}}});
    await apply(1,save('a','08:00'));await apply(2,save('b','09:30'));await apply(3,save('c',null));
    await apply(4,{action:'set-transport',stopId:'b',arrival:{from:'a',mode:'pedestrian'}});
    const arrange={action:'arrange-day',stopIds:['b','a','c']};
    await apply(5,{...arrange,stopIds:['b','a']},422);
    await apply(5,{...arrange,action:'reorder-day'},422);
    await apply(5,arrange);
    const arranged=await read();
    expect(arranged.activities).toMatchObject([{id:'b',time:'08:00'},{id:'a',time:'09:30',arrival:{from:'b',mode:'pedestrian'}},{id:'c',time:null}]);
    expect(arranged.activities[0].arrival).toBeUndefined();
    await apply(6,{action:'set-time-lock',stopId:'b',locked:true});
    await apply(7,{...arrange,stopIds:['a','b','c']},409);
    const copy={action:'copy-day',first:'b',targetDay:2,operationId:randomUUID().replaceAll('-','').slice(0,20)};
    await apply(7,{...copy,targetDay:1},422);
    await apply(7,{...copy,first:'a'},422);
    vi.stubEnv('TRIPMATE_DAY_TOOLS','off');
    try{await apply(7,copy,409);}finally{vi.unstubAllEnvs()}
    for(let i=0;i<2;i++)await apply(7,copy);
    const plan=await read();
    expect(plan.trip.revision).toBe(8);
    expect(plan.activities).toHaveLength(6);
    const [first,second,last]=plan.activities.slice(3);
    expect(first).toMatchObject({title:'b',time:'08:00',dayIndex:2,date:null,location:'Huế'});
    expect(first.visit).toEqual({minutes:30});
    expect(first.id).not.toBe('b');
    expect(second.arrival).toEqual({from:first.id,mode:'pedestrian'});
    expect(last.time).toBeNull();
    for(const field of ['visited','sharedNote','previousSlot','timeLocked','photoSuggestionId','priority'])expect(first).not.toHaveProperty(field);
    expect(plan.activities[0]).toMatchObject({sharedNote:'meeting',timeLocked:true,priority:true});
    await apply(8,{...arrange,stopIds:['b','a',last.id]},422);
    await apply(8,{action:'set-transport',stopId:first.id,arrival:{from:'c',mode:'motorcycle'}});
    await apply(9,{...arrange,stopIds:[second.id,first.id,last.id]});
    const dayTwo=(await read()).activities.slice(3);
    expect(dayTwo[0]).toMatchObject({id:second.id,arrival:{from:'c',mode:'motorcycle'}});
    expect(dayTwo[1]).toMatchObject({id:first.id,arrival:{from:second.id,mode:'pedestrian'}});
    await apply(10,{action:'undo-order'});
    const reverted=(await read()).activities.slice(3);
    expect(reverted[0]).toMatchObject({id:first.id,arrival:{from:'c',mode:'motorcycle'}});
    expect(reverted[1]).toMatchObject({id:second.id,arrival:{from:first.id,mode:'pedestrian'}});
  });

  it('persists custom coordinates and transport on adjacent itinerary stops',async()=>{
    const post=(url:string,body:object)=>app.request(url,{
      method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+owner.token},
      body:JSON.stringify({operationId:randomUUID().replaceAll('-','').slice(0,20),...body}),
    });
    const created=await post('/v1/trips',{title:'Huế',destination:'Huế',timezone:'Asia/Ho_Chi_Minh',
      startDate:null,endDate:null,savedPlaceIds:[]});
    expect(created.status).toBe(200);
    const path='/v1/trips/'+(await created.json()).id;
    const save=(baseRevision:number,stopId:string,time:string)=>post(path+'/apply',{
      action:'save-stop',baseRevision,stopId,privateNote:'',
      fields:{title:stopId,time,dayIndex:1,date:null,placeId:null,location:'Huế',sharedNote:'',
        visit:{minutes:40,windows:[{open:'08:00',close:'12:00'}]},
        coordinates:[16.47,stopId==='first'?107.57:107.58]},
    });
    expect((await save(1,'first','08:00')).status).toBe(200);
    expect((await save(2,'second','09:00')).status).toBe(200);
    const arrival={from:'first',mode:'motorcycle'};
    expect((await post(path+'/apply',{action:'set-transport',baseRevision:3,stopId:'first',arrival})).status).toBe(422);
    expect((await post(path+'/apply',{action:'set-transport',baseRevision:3,stopId:'second',arrival})).status).toBe(200);
    expect((await save(4,'second','09:10')).status).toBe(200);
    const read=await app.request(path,{headers:{authorization:'Bearer '+owner.token}});
    expect((await read.json()).activities[1]).toMatchObject({arrival,coordinates:[16.47,107.58]});
    expect((await save(5,'third','11:00')).status).toBe(200);
    const order=(stopIds:string[])=>post(path+'/apply',{action:'reorder-day',baseRevision:6,stopIds});
    for(const ids of [['first','third','third'],['second','first','third'],['first','third','unknown']])
      expect((await order(ids)).status).toBe(422);
    expect((await order(['first','third','second'])).status).toBe(200);
    const result=await app.request(path,{headers:{authorization:'Bearer '+owner.token}});
    const updated=await result.json();
    expect(updated.trip.revision).toBe(7);
    expect(updated.activities).toMatchObject([{id:'first',time:'08:00'},
      {id:'third',time:'09:10',arrival,previousSlot:{time:'11:00'}},
      {id:'second',time:'11:00',previousSlot:{time:'09:10'}}]);
    expect(updated.activities[2].arrival).toBeUndefined();
    expect(updated.activities[2].visit).toEqual({minutes:40,windows:[{open:'08:00',close:'12:00'}]});
    const timed=(times:string[])=>post(path+'/apply',{action:'reorder-day',baseRevision:7,
      stopIds:['first','second','third'],times});
    for(const times of [['07:00','09:10','10:30'],['08:00','08:25','10:30'],['08:00','10:00','11:30']])
      expect((await timed(times)).status).toBe(422);
    expect((await timed(['08:00','09:30','10:45'])).status).toBe(200);
    const saved=await app.request(path,{headers:{authorization:'Bearer '+owner.token}});
    expect((await saved.json()).activities[1]).toMatchObject({id:'second',time:'09:30',visit:{minutes:40}});
  });

  it('allows only the owner to observe a minimal main inbox pointer and its removal', async () => {
    const {db} = getFirebaseAdmin();
    const path = 'beta2Accounts/'+reader.uid+'/threads';
    const key = 'e'.repeat(32);
    const ref = db.doc(path+'/'+key);
    const own = doc(reader.store,ref.path);
    const denied = {code:'permission-denied'};
    try {
      await ref.set({box:'main'});
      expect((await getDocFromServer(own)).data()).toEqual({box:'main'});
      await expect(getDocFromServer(doc(owner.store,ref.path))).rejects.toMatchObject(denied);
      await expect(getDocsFromServer(collection(reader.store,path))).rejects.toMatchObject(denied);
      await expect(setDoc(own,{box:'main'})).rejects.toMatchObject(denied);
      await expect(getDocFromServer(doc(reader.store,path+'/invalid'))).rejects.toMatchObject(denied);
      await expect(getDocFromServer(doc(reader.store,'beta2Threads/'+key))).rejects.toMatchObject(denied);
      for (const row of [{box:'waiting'},{box:'main',body:'private'}]) {
        await ref.set(row);
        await expect(getDocFromServer(own)).rejects.toMatchObject(denied);
      }
      await ref.delete();
      expect((await getDocFromServer(own)).exists()).toBe(false);
      await expect(getDocFromServer(doc(owner.store,ref.path))).rejects.toMatchObject(denied);
    } finally { await ref.delete(); }
  });

  it('enforces the four trip roles, field ownership, revocation and both directions of block', async () => {
    const admin = getFirebaseAdmin();
    const signal = 'beta2Accounts/' + owner.uid + '/notifications/' + 'a'.repeat(32);
    const own = doc(owner.store, signal);
    expect((await getDocFromServer(own)).exists()).toBe(false);
    await admin.db.doc(signal).set({ type: 'message', latest: 'example' });
    expect((await getDocFromServer(own)).data()?.latest).toBe('example');
    await expect(getDocFromServer(doc(reader.store, signal))).rejects.toMatchObject({ code: 'permission-denied' });
    await expect(setDoc(own, { type: 'message' })).rejects.toMatchObject({ code: 'permission-denied' });
    await admin.db.doc(signal).set({ type: 'invite' });
    await expect(getDocFromServer(own)).rejects.toMatchObject({ code: 'permission-denied' });
    await admin.db.doc(signal).delete();
    const grant = admin.db.doc(`${path}/grants/${reader.uid}`);
    const privatePath = `${path}/private/${reader.uid}`;
    const planPath = `${path}/plans/current`;
    const projectionPath = `${path}/projections/current`;
    expect((await (await request(owner)).json()).role).toBe('OWNER');
    expect((await request(outsider)).status).toBe(404);
    expect((await request(unverified)).status).toBe(403);
    await expect(getDocFromServer(doc(unverified.store, planPath))).rejects.toMatchObject({ code: 'permission-denied' });
    await expect(getDocFromServer(doc(owner.store, privatePath))).rejects.toMatchObject({ code: 'permission-denied' });
    for (const role of ['EDITOR', 'COMPANION', 'VIEWER'] as const) {
      await grant.set({ role, state: 'ACTIVE', expiresAt: null });
      const response = await request(reader);
      expect(response.status).toBe(200);
      const result = await response.json();
      expect(result.role).toBe(role);
      if (role === 'VIEWER') {
        expect(result.activities[0]).toEqual(activity);
        await expect(getDocFromServer(doc(reader.store, planPath))).rejects.toMatchObject({ code: 'permission-denied' });
        expect((await getDocFromServer(doc(reader.store, projectionPath))).exists()).toBe(true);
      } else {
        expect(result.activities[0].sharedNote).toBe('Meet at the entrance');
        expect((await getDocFromServer(doc(reader.store, privatePath))).exists()).toBe(true);
      }
      await expect(setDoc(doc(reader.store, planPath), { revision: 2 })).rejects.toMatchObject({ code: 'permission-denied' });
    }
    for (const [from, to] of [[owner, reader], [reader, owner]]) {
      const block = admin.db.doc(`beta2Accounts/${from.uid}/blocks/${to.uid}`);
      await block.set({ blocked: true });
      expect((await request(reader)).status).toBe(404);
      await expect(getDocFromServer(doc(reader.store, projectionPath))).rejects.toMatchObject({ code: 'permission-denied' });
      await block.delete();
    }
    await grant.update({ state: 'REVOKED' });
    const revoked = await request(reader);
    expect(revoked.status).toBe(404);
    expect(await revoked.json()).toEqual({ code: 'unavailable', retryable: false, requestId: expect.any(String) });
    await expect(getDocFromServer(doc(reader.store, projectionPath))).rejects.toMatchObject({ code: 'permission-denied' });
  }, 30_000);

  it('verifies a Firebase account and records a single confirmed OTP receipt', async () => {
    const admin = getFirebaseAdmin();
    const pending = await actor('verify', false);
    let deliveredCode = '';
    const authority = createAuthority({ otp: createAuthOtpHandler({
      ...admin,
      emulatorMode: true,
      sendMail: async (message: { code: string }) => { deliveredCode = message.code; },
    }) });
    const headers = { 'content-type': 'application/json', authorization: `Bearer ${pending.token}` };
    const submit = (action: string, body: object) => authority.request(`/v1/auth/otp/${action}`, {
      method: 'POST', headers, body: JSON.stringify(body),
    });
    expect((await submit('request-verification', {})).status).toBe(200);
    expect(deliveredCode.length).toBe(6);
    const verify = await submit('verify-email', { code: deliveredCode });
    expect(verify.status).toBe(200);
    expect((await admin.auth.getUser(pending.uid)).emailVerified).toBe(true);
    const reference = admin.db.doc(`authOtpChallenges/verify_${pending.uid}`);
    const challenge = (await reference.get()).data()!;
    expect(challenge.status).toBe('confirmed');
    expect((await submit('verify-email', { code: deliveredCode })).status).toBe(200);
    const receipt = (await admin.db.doc(`authOtpReceipts/${challenge.operationId}`).get()).data();
    expect(receipt).toEqual({
      status: 'confirmed', correlationId: challenge.operationId, purpose: 'email_verify', confirmedAt: expect.any(Number),
    });
  }, 30_000);

  it('starts verified sessions without a form and preserves the chosen identity', async () => {
    const fresh = await actor('quickstart');
    const store = getFirebaseAdmin().db;
    await store.doc('members/' + fresh.uid).delete();
    const post = (client: Client, body: object) => app.request('/v1/account/onboarding', {
      method: 'POST', headers: { authorization: 'Bearer ' + client.token, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const auto = { automatic: true };
    expect((await post(unverified, auto)).status).toBe(403);
    expect((await post(fresh, { ...auto, handle: 'forced' })).status).toBe(422);
    const [one, two] = await Promise.all([post(fresh, auto), post(fresh, auto)]);
    expect(one.status).toBe(200);
    const first = await one.json();
    expect(first.handle).toMatch(/^ban-[a-f0-9]{16}$/);
    expect(first.tastes).toEqual([]);
    expect(await two.json()).toEqual(first);
    const rename = { ...first, handle: 'chosen-' + randomUUID().slice(0, 12), displayName: 'An' };
    expect(await (await post(fresh, rename)).json()).toEqual(rename);
    expect((await store.doc('beta2Profiles/' + first.handle).get()).exists).toBe(false);
    expect((await store.doc('members/' + fresh.uid).get()).data()?.profileId).toBe(rename.handle);
    expect((await post(fresh, { ...rename, handle: 'another' })).status).toBe(409);
    expect((await post(reader, first)).status).toBe(409);
    expect(await (await post(fresh, auto)).json()).toEqual(rename);
  }, 30000);

  it('publishes text and guide shares, links places, and forks an immutable guide version', async () => {
    const key = () => randomUUID().replaceAll('-', '').slice(0, 20);
    const call = (client: Client, path: string, body?: object, method = body ? 'POST' : 'GET') => app.request(path, {
      method, headers: { 'content-type': 'application/json', authorization: `Bearer ${client.token}` },
      body: body && JSON.stringify(body),
    });
    const handle = 'owner-' + key();
    const enrollment = { handle, displayName: 'Người đi Hội An', tastes: ['Văn hóa', 'Cà phê', 'Đi tự túc'] };
    expect((await call(owner, '/v1/account/onboarding', enrollment)).status).toBe(200);
    expect((await call(reader, '/v1/account/onboarding', enrollment)).status).toBe(409);
    const readerProfile = { ...enrollment, handle: 'reader-' + key(), tastes: [] };
    expect((await call(reader, '/v1/account/onboarding', readerProfile)).status).toBe(200);
    const guestApi = createAuthority({ publicBrowsing: true });
    const reviewPath = '/v1/places/hoi-an/review';
    for (const stars of [3, 4]) expect((await call(owner, reviewPath, { stars, text: 'Hoi An' }, 'PUT')).status).toBe(200);
    const readReviews = async () => (await guestApi.request(reviewPath + 's')).json();
    expect((await readReviews()).items[0]).not.toHaveProperty('visitLength');
    const writeVisit = (visitLength: unknown) => call(owner, reviewPath, { stars: 4, text: 'Hoi An', visitLength }, 'PUT');
    expect((await writeVisit('under30m')).status).toBe(200);
    expect((await writeVisit('2to4h')).status).toBe(200);
    expect((await writeVisit('unknown')).status).toBe(422);
    expect((await call(owner, reviewPath, { stars: 4, text: 'Hoi An' }, 'PUT')).status).toBe(200);
    expect((await readReviews()).items[0].visitLength).toBe('2to4h');
    expect((await writeVisit(null)).status).toBe(200);
    const publicPage = await readReviews();
    expect(publicPage.items[0].visitLength).toBeNull();
    expect(publicPage.items).toHaveLength(1);
    expect(publicPage.items[0].stars).toBe(4);
    expect(JSON.stringify(publicPage)).not.toContain(owner.uid);
    const { writeKey } = await import('../src/accounts.ts');
    const reviews = getFirebaseAdmin().db.collection('beta2PlaceReviews/hoi-an/entries');
    await Promise.all(Array.from({ length: 20 }, (_, i) => reviews.doc('hidden-reviewer-' + i).set({
      publicId: writeKey('hidden-reviewer-' + i, 'hoi-an'), stars: 3, text: 'Hidden', updatedAt: 1,
    })));
    // Put the current account beyond the first page regardless of its generated UID.
    await reviews.doc(owner.uid).update({ publicId: 'f'.repeat(32) });
    const fullPage = await (await guestApi.request(reviewPath + 's')).json();
    expect(fullPage.nextCursor).toMatch(/^[a-f0-9]{32}$/);
    expect(JSON.stringify(fullPage)).not.toContain('hidden-reviewer-');
    const lastPage = await (await guestApi.request(reviewPath + 's?cursor=' + fullPage.nextCursor)).json();
    expect(lastPage.nextCursor).toBeNull();
    expect([...fullPage.items, ...lastPage.items]).toEqual(publicPage.items);
    const restored = await (await guestApi.request(reviewPath + 's?restore=1')).json();
    expect(restored).toEqual({ items: publicPage.items, nextCursor: null, restoredPages: 1 });
    expect(JSON.stringify(restored)).not.toContain('hidden-reviewer-');
    expect(restored).not.toHaveProperty('ownReview');
    const personal = await (await call(owner, reviewPath + 's')).json();
    expect(personal.items).toEqual([]);
    expect(personal.ownReview).toEqual({ text: 'Hoi An', stars: 4, visitLength: null, updatedAt: expect.any(Number) });
    expect((await (await call(reader, reviewPath + 's')).json()).ownReview).toBeNull();
    const edit = { baseUpdatedAt: personal.ownReview.updatedAt, text: 'Bến sông', stars: 5 };
    const competing = { ...edit, text: 'Phố cổ' };
    const results = await Promise.all([edit, competing].map(value => call(owner, reviewPath, value, 'PUT')));
    expect(results.map(response => response.status).sort()).toEqual([200, 409]);
    const winner = results[0].status === 200 ? edit : competing;
    const current = async () => (await (await call(owner, reviewPath + 's')).json()).ownReview;
    const accepted = await current();
    expect(accepted.text).toBe(winner.text);
    expect(accepted.updatedAt).toBeGreaterThan(edit.baseUpdatedAt);
    expect((await call(owner, reviewPath, winner, 'PUT')).status).toBe(200);
    expect((await call(owner, reviewPath, { ...edit, text: 'Stale', baseUpdatedAt: null }, 'PUT')).status).toBe(409);
    expect(await current()).toEqual(accepted);
    const guide = {
      operationId: key(), title: 'Ngày quanh phố cổ', destination: 'Hội An', summary: 'Gợi ý chuyến đi',
      tips: 'Dành thời gian cho từng điểm đến.', visibility: 'members',
      itinerary: [{ label: 'Ngày 1', placeIds: ['hoi-an', 'son-tra', 'ha-long'] }],
    };
    const mixedGuide = async (last: string) => {
      const stops = [
        {title:'Phố cổ Hội An',placeId:'hoi-an',time:'07:00'},
        {title:'Bến sông Hoài',placeId:null,time:'08:00'},
        {title:last,placeId:null,time:null},
      ];
      const result = await call(owner, '/v1/guides', {...guide,operationId:key(),itinerary:[{label:'Ngày 1',placeIds:['hoi-an'],stops}]});
      expect(result.status).toBe(200);
      const {id}=await result.json();
      expect((await guestApi.request('/v1/guides/'+id)).status).toBe(404);
      const data=await (await call(reader, '/v1/guides/'+id)).json();
      expect(data.visibility).toBe('members');
      expect(data.publishedAt).toBeGreaterThan(0);
      const snapshot = await (await call(reader, '/v1/guides/'+id+'?version=1')).json();
      expect(snapshot.publishedAt).toBe(data.publishedAt);
      expect(data.itinerary[0].stops).toEqual(stops);
      const found=await (await call(reader,'/v1/guides?query=hoi%20an')).json();
      expect(found.items.some((entry:{id:string})=>entry.id===id)).toBe(data.tier==='explore');
      await call(owner, '/v1/guides/'+id, undefined, 'DELETE');
      return data.tier;
    };
    expect(await mixedGuide('  pho co HOI AN ')).toBe('personal');
    expect(await mixedGuide('Chợ đêm Nguyễn Hoàng')).toBe('explore');
    const createdGuide = await call(owner, '/v1/guides', guide);
    expect(createdGuide.status, await createdGuide.clone().text()).toBe(200);
    const { id: guideId } = await createdGuide.json();
    const pinPath = '/v1/account/featured-guide';
    const featurePath = '/v1/profiles/'+handle+'/featured-guide';
    const featured = async () => (await guestApi.request(featurePath)).json();
    expect((await call(owner,pinPath,{guideId},'PUT')).status).toBe(404);
    const publicGuide = {...guide, visibility:'public',operationId:key()};
    const pinned = await (await call(owner,'/v1/guides',publicGuide)).json();
    expect(await (await call(owner,'/v1/guides',publicGuide)).json()).toEqual(pinned);
    expect((await call(owner,'/v1/guides',{...publicGuide,title:'Changed after timeout'})).status).toBe(409);
    const pin = {guideId:pinned.id};
    const guideList = '/v1/guides?placeId=hoi-an';
    const listed = async (res: Response) => {
      expect(res.status).toBe(200);
      return (await res.json()).items.map((item: {id:string})=>item.id);
    };
    const guestList = await listed(await guestApi.request(guideList));
    expect(guestList).toContain(pinned.id);
    expect(guestList).not.toContain(guideId);
    expect(await listed(await call(reader,guideList))).toEqual(expect.arrayContaining([pinned.id,guideId]));
    const hide = getFirebaseAdmin().db.doc('beta2Accounts/'+reader.uid+'/blocks/'+owner.uid);
    await hide.set({enabled:true});
    try {
      const blocked = await listed(await call(reader,guideList));
      expect(blocked).not.toContain(pinned.id);
      expect(blocked).not.toContain(guideId);
    } finally {await hide.delete()}
    expect(await listed(await call(reader,guideList))).toContain(pinned.id);
    expect((await call(reader,pinPath,pin,'PUT')).status).toBe(404);
    expect((await call(owner,pinPath,pin,'PUT')).status).toBe(200);
    expect(await featured()).toMatchObject({guide:{id:pinned.id,version:1}});
    expect((await call(owner,pinPath,{guideId:null},'PUT')).status).toBe(200);
    expect(await featured()).toEqual({guide:null});
    expect((await call(owner,pinPath,pin,'PUT')).status).toBe(200);
    expect((await call(owner,'/v1/guides',{...guide,...pin,operationId:key()})).status).toBe(200);
    expect(await featured()).toEqual({guide:null});
    expect(await (await call(reader,featurePath)).json()).toEqual({guide:null});
    expect((await call(owner,'/v1/guides',{...publicGuide,...pin,operationId:key()})).status).toBe(200);
    expect(await featured()).toMatchObject({guide:{version:3}});
    await call(owner,'/v1/guides/'+pinned.id,undefined,'DELETE');
    expect(await listed(await call(reader,guideList))).not.toContain(pinned.id);
    expect(await featured()).toEqual({guide:null});
    const published = await call(reader, `/v1/guides/${guideId}`);
    expect((await published.json()).tier).toBe('explore');
    const copy = { operationId: key(), startDate: null, guideId, version: 1 };
    const status = async (actor = reader, request = copy) => {
      const response = await call(actor, '/v1/trips/copy/status', request);
      expect(response.status).toBe(200);
      return response.json();
    };
    expect(await status()).toBeNull();
    const first = await call(reader, '/v1/trips/copy', copy);
    expect(first.status, await first.clone().text()).toBe(200);
    const { id: copyId } = await first.json();
    expect(await (await call(reader, '/v1/trips/copy', copy)).json()).toEqual({ id: copyId });
    expect((await call(owner, '/v1/guides', { ...guide, operationId: key(), guideId, title: 'Bản V2' })).status).toBe(200);
    expect(await status()).toEqual({id:copyId});
    expect(await status(owner)).toBeNull();
    expect(await status(reader,{...copy,version:2})).toBeNull();
    const noticePath='/v1/notifications?mode=all';
    const noticeForCopy=async()=> (await (await call(owner,noticePath)).json()).items
      .find((row:{href:string|null})=>row.href==='/guides/'+guideId+'?version=1');
    expect(await noticeForCopy()).toMatchObject({label:'1 lượt tạo chuyến · Bản 1 · Ngày quanh phố cổ'});
    const snapshot = await (await call(reader, `/v1/trips/${copyId}`)).json();
    expect(snapshot.trip).toMatchObject({ title: 'Ngày quanh phố cổ', source: { version: 1, author: handle } });
    const post = { operationId: key(), body: 'Bạn gợi ý gì ở Hội An?', kind: 'status', visibility: 'followers', placeIds: ['hoi-an'], mediaIds: [], guideId: null };
    const publishedPost = await call(owner, '/v1/community', post);
    expect(publishedPost.status, await publishedPost.clone().text()).toBe(200);
    const { id: postId } = await publishedPost.json();
    const planFromPost = { operationId:key(), title:'Miền Trung', destination:'Hội An', timezone:'Asia/Ho_Chi_Minh',
      startDate:null, endDate:null, savedPlaceIds:[], postPlaces:{ postId, placeIds:['hoi-an'] },
      savedSchedule:[{placeId:'hoi-an',day:1}] };
    expect((await call(reader, '/v1/trips', planFromPost)).status).toBe(404);
    expect(await (await call(owner, '/v1/community', post)).json()).toEqual({ id: postId });
    expect((await call(reader, `/v1/posts/${postId}`)).status).toBe(404);
    expect((await call(reader, `/v1/posts/${postId}/comments`)).status).toBe(404);
    expect((await call(reader, `/v1/posts/${postId}/comments`, { operationId: key(), body: 'Thử đến Sơn Trà.', placeIds: [] })).status).toBe(404);
    expect((await call(owner, `/v1/profiles/${readerProfile.handle}/follow`, { enabled: true }, 'PUT')).status).toBe(200);
    expect((await call(reader, `/v1/posts/${postId}`)).status).toBe(404);
    expect((await call(reader, `/v1/profiles/${handle}/follow`, { enabled: true }, 'PUT')).status).toBe(200);
    expect((await call(reader, '/v1/trips', {...planFromPost, savedSchedule:[], savedPlaceIds:['hoi-an']})).status).toBe(422);
    expect((await call(reader, '/v1/trips', {...planFromPost, savedSchedule:undefined,
      postPlaces:{postId, placeIds:['son-tra']}})).status).toBe(404);
    const hidePath='/v1/posts/'+postId+'/hidden';
    const hidden=async(user:Client)=>(await (await call(user,'/v1/account/hidden-posts')).json()).items;
    const following=async()=>(await (await call(reader,'/v1/community?mode=following')).json()).items
      .some((item:{id:string})=>item.id===postId);
    const dismiss={operationId:key(),hidden:true};
    expect(await following()).toBe(true);
    expect((await call(owner,hidePath,dismiss,'PUT')).status).toBe(403);
    expect((await call(outsider,hidePath,dismiss,'PUT')).status).toBe(404);
    vi.stubEnv('TRIPMATE_HIDE_POSTS','off');
    try{expect((await call(reader,hidePath,dismiss,'PUT')).status).toBe(409);}finally{vi.unstubAllEnvs()}
    for(let i=0;i<2;i++)expect((await call(reader,hidePath,dismiss,'PUT')).status).toBe(200);
    expect(await following()).toBe(false);
    expect(await hidden(reader)).toEqual([expect.objectContaining({version:dismiss.operationId,id:postId,handle})]);
    expect(await hidden(owner)).toEqual([]);
    const preferences='/v1/account/export?group=hiddenPosts';
    expect((await (await call(reader,preferences)).json()).items).toEqual([{id:postId,since:expect.any(Number)}]);
    expect((await (await call(owner,preferences)).json()).items).toEqual([]);
    const undo={hidden:false,previous:dismiss.operationId,operationId:key()};
    expect((await call(owner,hidePath,undo,'PUT')).status).toBe(409);
    expect((await call(reader,hidePath,undo,'PUT')).status).toBe(200);
    expect(await (await call(reader,hidePath,dismiss,'PUT')).json()).toEqual({ok:true,current:false});
    expect(await following()).toBe(true);
    const again={...dismiss,operationId:key()};
    expect((await call(reader,hidePath,again,'PUT')).status).toBe(200);
    expect((await call(reader,hidePath,{...undo,operationId:key()},'PUT')).status).toBe(409);
    expect((await call(reader,hidePath,undo,'PUT')).status).toBe(200);
    expect(await following()).toBe(false);
    await hide.set({enabled:true});
    try{
      expect((await hidden(reader))[0]).not.toHaveProperty('handle');
      expect((await call(reader,hidePath,{...undo,previous:again.operationId,operationId:key()},'PUT')).status).toBe(200);
    }finally{await hide.delete()}
    expect(await following()).toBe(true);
    const createdFromPost = await call(reader, '/v1/trips', planFromPost);
    expect(createdFromPost.status).toBe(200);
    const {id: itineraryId, initial: initialPlan} = await createdFromPost.json();
    expect(await (await call(reader, '/v1/trips', planFromPost)).json()).toEqual({id:itineraryId});
    const itinerary = await (await call(reader, '/v1/trips/'+itineraryId)).json();
    expect(initialPlan).toEqual(itinerary);
    expect(itinerary.activities).toMatchObject([{placeId:'hoi-an',dayIndex:1}]);
    expect(JSON.stringify(itinerary)).not.toContain(postId);
    expect(JSON.stringify(itinerary)).not.toContain(post.body);
    const scopedTrip = await (await call(owner, '/v1/trips', {
      operationId:key(), title:'Hội An',destination:'Hội An',timezone:'Asia/Ho_Chi_Minh',
      startDate:'2026-12-31',endDate:'2027-01-01',savedPlaceIds:[],
    })).json();
    const endpoint = '/v1/trips/'+scopedTrip.id;
    const grant = getFirebaseAdmin().db.doc('beta2Trips/'+scopedTrip.id+'/grants/'+reader.uid);
    const append = {action:'append-post',postId,operationId:key(),baseRevision:1,placeIds:['hoi-an'],days:[2]};
    for (const role of ['VIEWER','COMPANION']) {
      await grant.set({role,state:'ACTIVE',expiresAt:null});
      expect((await call(reader,endpoint+'/apply',append)).status).toBe(403);
    }
    await grant.update({role:'EDITOR'});
    expect((await call(reader,endpoint+'/apply',{...append,days:[3]})).status).toBe(422);
    expect((await call(reader,endpoint+'/apply',{...append,placeIds:['hoi-an','son-tra'],days:[1,2]})).status).toBe(404);
    expect((await call(reader,endpoint+'/apply',{...append,days:[1,2]})).status).toBe(422);
    for(let i=0;i<2;i++) expect((await call(reader,endpoint+'/apply',append)).status).toBe(200);
    expect((await call(reader,endpoint+'/apply',{...append,operationId:key(),baseRevision:2})).status).toBe(409);
    const amended = await (await call(owner,endpoint)).json();
    expect(amended.trip.revision).toBe(2);
    expect(amended.activities).toMatchObject([{placeId:'hoi-an',date:'2027-01-01'}]);
    expect(JSON.stringify(amended)).not.toContain(postId);
    vi.stubEnv('VITE_TRIPMATE_COMPANION','on');
    try {
      const timing={time:'08:45',minutes:60};
      const timed={...planFromPost,operationId:key(),startDate:'2027-01-01',endDate:'2027-01-01',
        savedSchedule:[{placeId:'hoi-an',day:1,timing}]};
      const dayPlan=await (await call(reader,'/v1/trips',timed)).json();
      expect(dayPlan.initial.activities).toMatchObject([{placeId:'hoi-an',time:'08:45',visit:{minutes:60}}]);
      expect(await (await call(reader,'/v1/trips',timed)).json()).toEqual({id:dayPlan.id});
      const edit='/v1/trips/'+dayPlan.id+'/apply';
      const second={...append,operationId:key(),days:[1],repeatOf:[dayPlan.initial.activities[0].id],times:[timing]};
      expect((await call(reader,edit,second)).status).toBe(422);
      expect((await call(reader,edit,{...second,days:[null]})).status).toBe(422);
      const fits={...second,operationId:key(),times:[{...timing,time:'09:45'}]};
      for(let i=0;i<2;i++)expect((await call(reader,edit,fits)).status).toBe(200);
      const updated=await (await call(reader,'/v1/trips/'+dayPlan.id)).json();
      expect(updated.activities).toMatchObject([{time:'08:45'},{time:'09:45'}]);
      expect(updated.trip.revision).toBe(2);
    }finally{vi.unstubAllEnvs()}
    const path = `/v1/posts/${postId}/comments`;
    const message = { operationId: key(), body: 'Thử đến Sơn Trà.', placeIds: ['son-tra'], placeNames: ['Quán Mơ & Mây, 12 Bạch Đằng'] };
    for (const placeNames of [[' '], ['a'.repeat(121)], ['A','a'], ['a','b','c','d']]) {
      expect((await call(reader, path, { ...message, placeNames })).status).toBe(422);
    }
    expect((await call(reader,path,{...message,placeIds:['unknown-place']})).status).toBe(422);
    const reply = await call(reader, path, message);
    expect(reply.status, await reply.clone().text()).toBe(200);
    expect(await (await call(reader,path,message)).json()).toEqual(await reply.json());
    expect((await call(reader,path,{ ...message,placeNames:['Nơi khác'] })).status).toBe(409);
    const feedback = async (actor: Client) => (await (await call(actor, '/v1/notifications?mode=all')).json()).items
      .filter((notice:{type:string}) => notice.type === 'comment');
    const initialFeedback = await feedback(owner);
    expect(initialFeedback).toMatchObject([{href:'/posts/'+postId,read:false}]);
    expect(JSON.stringify(initialFeedback)).not.toContain(message.placeNames[0]);
    expect(await feedback(reader)).toEqual([]);
    const discussion = await call(owner, path);
    expect(discussion.status, await discussion.clone().text()).toBe(200);
    const comments = await discussion.json();
    expect(comments.items).toHaveLength(1);
    expect(comments.items[0].placeIds).toEqual(['son-tra']);
    expect(comments.items[0].placeNames).toEqual(message.placeNames);
    const exported = await call(reader, '/v1/account/export?group=comments');
    expect(exported.status, await exported.clone().text()).toBe(200);
    expect((await exported.json()).items).toEqual([expect.objectContaining({text:message.body,placeNames:message.placeNames})]);
    const ownerComments=await call(owner,'/v1/account/export?group=comments');
    expect(ownerComments.status).toBe(200);
    expect((await ownerComments.json()).items).not.toContainEqual(expect.objectContaining({placeNames:message.placeNames}));
    const empty = { operationId:key(), body:'  ', placeIds:[] };
    expect((await call(reader,path,empty)).status).toBe(422);
    expect((await call(reader,path,{ ...empty,placeIds:['son-tra','son-tra'] })).status).toBe(422);
    for (const place of [{placeIds:['son-tra']},{placeNames:['Bến đò cũ']}]) {
      const draft = { ...empty, operationId:key(), ...place };
      const first = await call(reader,path,draft);
      expect(first.status).toBe(200);
      expect(await (await call(reader,path,draft)).json()).toEqual(await first.json());
      const mine = await (await call(reader,'/v1/account/export?group=comments')).json();
      expect(mine.items).toContainEqual(expect.objectContaining({text:'',...place}));
      const thread = await (await call(owner,path)).json();
      expect(thread.items.filter((row:{body:string}) => !row.body)).toContainEqual(expect.objectContaining(place));
    }
    expect((await (await call(owner,path)).json()).items).toHaveLength(3);
    expect(await feedback(owner)).toMatchObject([{id:initialFeedback[0].id,read:false}]);
    expect((await call(owner, '/v1/notifications/'+initialFeedback[0].id+'/read?version='+initialFeedback[0].version, {}, 'PUT')).status).toBe(409);
    await call(reader, `/v1/profiles/${handle}/follow`, {enabled:false}, 'PUT');
    expect(await feedback(owner)).toMatchObject([{href:null,label:'Nội dung này hiện không khả dụng.'}]);
    await call(reader, `/v1/profiles/${handle}/follow`, {enabled:true}, 'PUT');
    const share = await call(owner, '/v1/community', { ...post, operationId: key(), kind: 'trip', guideId });
    expect(share.status).toBe(200);
    const shareId = (await share.json()).id;
    expect((await (await call(reader, `/v1/posts/${shareId}`)).json()).trip).toMatchObject({ id: guideId, version: 2 });
    const feedReads = vi.spyOn(getFirebaseAdmin().db, 'getAll');
    try {
      const feed = await (await call(reader, '/v1/community?handle=' + handle)).json();
      expect(feed.items).toContainEqual(expect.objectContaining({
        id: shareId, trip: expect.objectContaining({ id: guideId, version: 2 }),
      }));
      const paths = feedReads.mock.calls.map(args => args.map(ref => ref && typeof ref === 'object' && 'path' in ref ? ref.path : ''));
      const guidePath = 'beta2Guides/' + guideId;
      const accountPath = 'beta2Accounts/' + owner.uid;
      expect(paths.filter(batch => batch.includes(guidePath))).toHaveLength(1);
      expect(paths.filter(batch => batch.includes(accountPath))).toEqual([expect.arrayContaining([guidePath, accountPath])]);
      const replies = '/v1/posts/' + shareId + '/comments';
      expect((await call(owner, replies, { operationId: key(), body: 'Hẹn ở bến sông', placeIds: [] })).status).toBe(200);
      feedReads.mockClear();
      const discussion = await (await call(reader, replies)).json();
      expect(discussion.items).toMatchObject([{ body: 'Hẹn ở bến sông', author: { handle } }]);
      const refs = feedReads.mock.calls.flat().map(ref => ref && typeof ref === 'object' && 'path' in ref ? ref.path : '');
      expect(refs).not.toContain(guidePath);
      expect(refs.filter(path => path === accountPath)).toHaveLength(1);
    } finally { feedReads.mockRestore(); }
    const privatePost = await call(owner, '/v1/community', { ...post, operationId: key(), visibility: 'private' });
    expect(privatePost.status).toBe(200);
    const privatePath = `/v1/posts/${(await privatePost.json()).id}`;
    {
      const db = getFirebaseAdmin().db;
      const discussion = privatePath + '/comments';
      const refs = Array.from({ length: 61 }, (_, i) =>
        db.collection('beta2Posts/' + privatePath.split('/').pop() + '/comments').doc('reply-' + String(i).padStart(3,'0')));
      const insert = db.batch();
      refs.forEach((ref,i) => insert.create(ref, {
        uid: owner.uid, createdAt: Date.now() - i, placeIds: [], body: 'Lịch hẹn ' + i,
      }));
      await insert.commit();
      try {
        expect((await call(reader,discussion + '?restore=2')).status).toBe(404);
        expect((await call(owner,discussion + '?restore=5')).status).toBe(422);
        const first = await (await call(owner,discussion)).json();
        expect(first.items).toHaveLength(20);
        expect(first.restoredPages).toBeUndefined();
        const second = await (await call(owner,discussion + '?restore=4&cursor=' + first.nextCursor)).json();
        expect(second.items).toHaveLength(20);
        expect(second.restoredPages).toBeUndefined();
        const restored = await (await call(owner,discussion + '?restore=2')).json();
        expect(restored.restoredPages).toBe(2);
        expect(restored.items).toHaveLength(60);
        expect(restored.items.slice(0,40)).toEqual([...first.items,...second.items]);
        expect(restored.nextCursor).toBe(refs[59].id);
      } finally {
        const cleanup = db.batch();
        for (const ref of refs) cleanup.delete(ref);
        await cleanup.commit();
      }
    }
    const mine = '/v1/community?mode=private';
    expect((await guestApi.request(mine)).status).toBe(401);
    expect((await call(reader,mine+'&handle='+handle)).status).toBe(404);
    const personalPosts = await (await call(owner,mine)).json();
    expect(personalPosts.items).toContainEqual(expect.objectContaining({id:privatePath.split('/').pop()}));
    expect(personalPosts.items.every((item:{visibility:string;groupId?:string})=>item.visibility==='private' && !item.groupId)).toBe(true);
    expect(JSON.stringify(await (await call(reader,mine)).json())).not.toContain(privatePath.split('/').pop()!);
    const allowedDetail = await call(owner, privatePath);
    const deniedDetail = await call(reader, privatePath);
    expect(allowedDetail.status).toBe(200);
    expect(deniedDetail.status).toBe(404);
    for (const detail of [allowedDetail, deniedDetail]) {
      expect(detail.headers.get('cache-control')).toBe('private, no-store');
    }
    expect((await call(reader, privatePath + '/comments', { operationId: key(), body: 'Bình luận', placeIds: [] })).status).toBe(404);
    const publicPost = await call(owner, '/v1/community', { ...post, operationId: key(), visibility: 'public' });
    expect(publicPost.status).toBe(200);
    const publicId = (await publicPost.json()).id;
    const publicPath = '/v1/posts/' + publicId;
    const store = getFirebaseAdmin().db;
    const publicRef = store.doc('beta2Posts/' + publicId);
    const batches = vi.spyOn(store, 'getAll');
    try {
      const cold = await call(outsider, publicPath);
      expect(cold.status).toBe(200);
      expect(batches).toHaveBeenCalledTimes(2);
      batches.mockClear();
      expect(await (await call(outsider, publicPath)).json()).toEqual(await cold.json());
      expect(batches).toHaveBeenCalledTimes(1);
      expect(batches.mock.calls[0]).toHaveLength(6);
      // Previous article and visitor must not determine the new reader's rights.
      for (const [from, to] of [[reader,owner],[owner,reader]]) {
        const edge = store.doc(`beta2Accounts/${from.uid}/blocks/${to.uid}`);
        await edge.set({blocked:true});
        try {
          expect((await call(reader, publicPath)).status).toBe(404);
          expect((await call(outsider, publicPath)).status).toBe(200);
        } finally { await edge.delete(); }
      }
      const like = store.doc(`beta2Accounts/${reader.uid}/hearts/${publicId}`);
      await like.set({enabled:true});
      await publicRef.update({heartCount:1});
      try {
        expect((await (await call(reader, publicPath)).json()).hearted).toBe(true);
        expect((await (await call(outsider, publicPath)).json()).hearted).toBe(false);
      } finally { await like.delete(); await publicRef.update({heartCount:0}); }
      await publicRef.update({visibility:'private'});
      expect((await call(outsider, publicPath)).status).toBe(404);
      await publicRef.update({visibility:'public',uid:reader.uid});
      const changed = store.doc(`beta2Accounts/${reader.uid}/blocks/${outsider.uid}`);
      await changed.set({blocked:true});
      try { expect((await call(outsider, publicPath)).status).toBe(404); }
      finally { await changed.delete(); }
    } finally {
      batches.mockRestore();
      await publicRef.update({visibility:'public',uid:owner.uid});
    }
    const collection = await call(reader, '/v1/saved-collections', { operationId: key(), title: 'Hội An cuối tuần' });
    const collectionId = (await collection.json()).id;
    const renamePath='/v1/saved-collections/'+collectionId;
    const rename={operationId:key(),title:'Phố cổ',previous:'Hội An cuối tuần'};
    expect((await call(outsider,renamePath,rename,'PUT')).status).toBe(404);
    for(let i=0;i<2;i++)expect((await call(reader,renamePath,rename,'PUT')).status).toBe(200);
    expect((await call(reader,renamePath,{...rename,title:'Đi dạo',operationId:key()},'PUT')).status).toBe(409);
    const saved = { enabled: true, collectionId };
    const guidePath = `/v1/saved/guide/${guideId}`;
    const postPath = `/v1/saved/post/${postId}`;
    expect((await call(reader, '/v1/saved/son-tra', { enabled: true }, 'PUT')).status).toBe(200);
    expect((await call(reader, '/v1/saved/place/son-tra', saved, 'PUT')).status).toBe(200);
    expect((await call(reader, guidePath, saved, 'PUT')).status).toBe(200);
    expect((await call(reader, postPath, saved, 'PUT')).status).toBe(200);
    expect((await call(reader,postPath,{...saved,collectionId:'default',restoreOnly:true},'PUT')).status).toBe(409);
    const list = async () => (await (await call(reader, `/v1/saved?collectionId=${collectionId}`)).json()).items;
    expect(await list()).toEqual(expect.arrayContaining(['place', 'guide', 'post'].map(kind => expect.objectContaining({ kind, available: true }))));
    const enriched = await list();
    expect(enriched).toContainEqual(expect.objectContaining({ kind: 'guide', guidePreview: expect.objectContaining({ version: 2, handle }) }));
    expect(enriched).toContainEqual(expect.objectContaining({ kind: 'post', postPreview: expect.objectContaining({ author: expect.objectContaining({ handle }) }) }));
    expect(await (await call(reader, '/v1/saved?collectionId=' + collectionId + '&restore=2')).json())
      .toEqual({ items: enriched, restoredPages: 2, nextCursor: null });
    expect(await (await call(reader, postPath)).json()).not.toHaveProperty('postPreview');
    const verifyIndependentCopy = async (withdrawn=false) => {
      const current = await (await call(reader, `/v1/trips/${copyId}`)).json();
      const stored=await getFirebaseAdmin().db.doc('beta2Trips/'+copyId).get();
      expect(stored.data()?.source).toEqual(snapshot.trip.source);
      expect(current.trip.source).toEqual(withdrawn ? undefined : snapshot.trip.source);
      expect(current.trip.title).toBe(snapshot.trip.title);
      const entries=await (await call(reader,'/v1/trips?preferred='+copyId)).json();
      const summary=entries.items.find((row:{id:string})=>row.id===copyId);
      expect(summary.available).toBe(true);
      expect(summary.trip).not.toHaveProperty('source');
      expect(current.activities).toEqual(snapshot.activities);
    };
    expect((await call(reader, guidePath, { enabled: false }, 'PUT')).status).toBe(200);
    expect(await list()).not.toContainEqual(expect.objectContaining({ kind: 'guide', id: guideId }));
    expect((await (await call(reader, `/v1/guides/${guideId}`)).json()).version).toBe(2);
    await verifyIndependentCopy();
    expect((await call(reader, guidePath, saved, 'PUT')).status).toBe(200);
    expect((await call(reader, `/v1/profiles/${handle}/follow`, { enabled: false }, 'PUT')).status).toBe(200);
    expect((await call(owner, `/v1/guides/${guideId}`, undefined, 'DELETE')).status).toBe(200);
    expect(await list()).toEqual(expect.arrayContaining([
      { kind: 'guide', id: guideId, collectionId, available: false },
      { kind: 'post', id: postId, collectionId, available: false },
    ]));
    expect((await call(reader, guidePath, { enabled: false }, 'PUT')).status).toBe(200);
    expect((await call(reader, postPath, { enabled: false }, 'PUT')).status).toBe(200);
    expect((await call(reader, '/v1/saved/son-tra', { enabled: false }, 'PUT')).status).toBe(200);
    expect(await list()).toEqual([]);
    await verifyIndependentCopy(true);
    expect(await (await call(reader, '/v1/trips/copy', copy)).json()).toEqual({ id: copyId });
    expect((await call(reader, '/v1/trips/copy', { ...copy, startDate: '2026-12-15' })).status).toBe(409);
    expect((await call(reader, '/v1/trips/copy', { ...copy, operationId: key() })).status).toBe(404);
    expect(await status()).toEqual({id:copyId});
    expect((await (await call(reader, `/v1/trips/${copyId}`)).json()).activities).toHaveLength(3);
    // Normal edits keep earlier editions available. A withdrawal followed
    // by a publication must preserve the withdrawal across further edits.
    for (const version of [3,4]) {
      expect((await call(owner, '/v1/guides', { ...guide, operationId: key(), guideId, title: 'Bản V'+version })).status).toBe(200);
      for (const hidden of [1,2]) expect((await call(reader, '/v1/guides/'+guideId+'?version='+hidden)).status).toBe(404);
      expect((await call(reader, '/v1/guides/'+guideId+'?version=3')).status).toBe(200);
      await verifyIndependentCopy(true);
      expect((await call(reader, '/v1/trips/copy', { ...copy, operationId:key() })).status).toBe(404);
    }

  }, 30_000);

  it('opens an unenrolled account, creates its automatic profile and checks membership again on every read', async () => {
    const client = await actor('account-entry');
    const member = getFirebaseAdmin().db.doc('members/' + client.uid);
    await member.delete();
    const headers = { authorization: 'Bearer ' + client.token, 'content-type': 'application/json' };
    const read = () => app.request('/v1/account', { headers });
    expect(await (await read()).json()).toMatchObject({ profile: null });
    const enrollment = await app.request('/v1/account/onboarding', {
      method: 'POST', headers, body: JSON.stringify({ automatic: true }),
    });
    expect(enrollment.status).toBe(200);
    const profile = await enrollment.json();
    expect(await (await read()).json()).toMatchObject({ profile, canChooseHandle: true });
    for (const state of [{ enabled: false }, { enabled: true, status: 'disabling' }, { enabled: true, sandboxSynthetic: true }]) {
      await member.set(state);
      const denied = await read();
      expect(denied.status).toBe(403);
      expect(await denied.json()).toEqual({ code: 'account-unavailable', retryable: false, requestId: expect.any(String) });
    }
    await member.set({ enabled: true, status: 'active' });
    expect(await (await read()).json()).toMatchObject({ profile, canChooseHandle: true });
  });

  it('admits five post photo slots and reads an attached private WebP through the authorized post', async () => {
    const [owner, reader] = await Promise.all([actor('album-owner'), actor('album-reader')]);
    for (const client of [owner, reader]) {
      const enrollment = await app.request('/v1/account/onboarding', {
        method: 'POST', headers: { authorization: 'Bearer ' + client.token, 'content-type': 'application/json' },
        body: JSON.stringify({automatic:true}),
      });
      expect(enrollment.status).toBe(200);
    }
    const bytes = await readFile(new URL('../../../apps/web/public/assets/catalog/hoi-an-thumb.webp', import.meta.url));
    let storageReads = 0;
    let storageDeletes = 0;
    let duringDownload: (() => Promise<unknown>) | undefined;
    const originalFetch = globalThis.fetch;
    vi.stubEnv('TRIPMATE_MEDIA_SUPABASE_URL', 'https://storage.example.test');
    vi.stubEnv('TRIPMATE_MEDIA_SUPABASE_KEY', 'sb_secret_test_only');
    vi.stubGlobal('fetch', async (input: URL | string, options?: RequestInit) => {
      const value = new URL(String(input));
      if (value.hostname !== 'storage.example.test') return originalFetch(input, options);
      const headers = new Headers(options?.headers);
      if (options?.method === 'DELETE') {
        expect(value.pathname).toBe('/functions/v1/tripmate-media');
        expect(headers.has('x-tm-proof')).toBe(true);
        storageDeletes++;
        return Response.json({ok:true});
      }
      expect(headers.get('apikey')).toBe('sb_secret_test_only');
      expect(headers.has('authorization')).toBe(false);
      if (options?.method === 'POST') return Response.json({ url: '/object/upload/sign/test?token=synthetic' });
      if (options?.method === 'GET') {
        storageReads++;
        await duringDownload?.();
      }
      return new Response(bytes, { headers: { 'content-type': 'image/webp', 'content-length': String(bytes.length) } });
    });
    try {
      const operationId = randomUUID().replaceAll('-', '').slice(0, 20);
      const signed = (index: number, targetId = operationId) => app.request('/v1/media/upload-intent', {
        method: 'POST', headers: { authorization: `Bearer ${owner.token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ scope: 'post', targetId, index, mime: 'image/webp', bytes: bytes.length,
          sha256: createHash('sha256').update(bytes).digest('hex') }),
      });
      expect((await signed(5)).status).toBe(422);
      const ticket = await signed(0);
      expect(ticket.status).toBe(200);
      const asset = await ticket.json();
      // The web outbox can recover this ID after a lost intent response.
      const slot = createHash('sha256').update(JSON.stringify([owner.uid, 'post:' + operationId + ':0'])).digest('hex').slice(0,32);
      expect(asset.id).toBe(slot);
      expect((await app.request('/v1/media/' + slot, {
        method:'DELETE',headers:{authorization:'Bearer ' + reader.token},
      })).status).toBe(404);
      expect(asset.uploadUrl).toContain('storage.example.test/storage/v1/object/upload/sign/');
      expect(await (await signed(0)).json()).toEqual({ id: asset.id, uploadUrl: null, expiresInSeconds: 0 });
      const ownerHandle = (await getFirebaseAdmin().db.doc(`beta2Accounts/${owner.uid}`).get()).data()!.handle;
      expect((await app.request(`/v1/profiles/${ownerHandle}/follow`, {
        method: 'PUT', headers: { authorization: `Bearer ${reader.token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ enabled: true }),
      })).status).toBe(200);
      const submitPhoto = (photoDescriptions: string[]) => app.request('/v1/community', {
        method: 'POST', headers: { authorization: `Bearer ${owner.token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ operationId, kind: 'photo', body: 'Ảnh Hội An', visibility: 'followers',
          placeIds: ['hoi-an'], mediaIds: [asset.id], photoDescriptions, guideId: null }),
      });
      expect((await submitPhoto(['a','b'])).status).toBe(422);
      expect((await submitPhoto(['x'.repeat(501)])).status).toBe(422);
      const published = await submitPhoto(['  Đèn lồng bên sông  ']);
      expect(published.status, await published.clone().text()).toBe(200);
      const { id } = await published.json();
      expect((await signed(0)).status).toBe(409);
      const db = getFirebaseAdmin().db;
      const fileRequest = (token: string) => app.request(`/v1/posts/${id}/media/${asset.id}`, { headers: { authorization: 'Bearer ' + token } });
      const fileReads = vi.spyOn(db, 'getAll');
      const paths = () => fileReads.mock.calls.map(args => args.map(ref =>
        ref && typeof ref === 'object' && 'path' in ref ? ref.path : ''));
      let photo: Response;
      try {
        photo = await fileRequest(reader.token);
        expect(photo.status).toBe(200);
        expect((await photo.arrayBuffer()).byteLength).toBe(bytes.length);
        const batches = paths();
        expect(batches.map(batch => batch.length)).toEqual([2, 1, 5, 8]);
        expect(batches[2]).toContain('beta2Media/' + asset.id);
        expect(batches[2]).toContain('members/' + owner.uid);
        expect(batches[3]).toEqual(expect.arrayContaining([
          'beta2Media/' + asset.id, 'members/' + reader.uid, 'members/' + owner.uid,
          'beta2Posts/' + id, 'beta2Accounts/' + reader.uid + '/following/' + owner.uid,
        ]));
        fileReads.mockClear();
        const stored = storageReads;
        expect((await app.request(`/v1/posts/${id}/media/${asset.id}`)).status).toBe(401);
        expect((await fileRequest(outsider.token)).status).toBe(404);
        expect(paths().flat()).not.toContain('beta2Media/' + asset.id);
        expect(paths().flat()).not.toContain('beta2Accounts/' + reader.uid + '/following/' + owner.uid);
        expect(paths().flat()).toContain('beta2Accounts/' + outsider.uid + '/following/' + owner.uid);
        expect(storageReads).toBe(stored);
        // A block discovered in the author batch may read metadata, never file bytes.
        const blocked = db.doc('beta2Accounts/' + owner.uid + '/blocks/' + reader.uid);
        await blocked.set({ blocked: true });
        try {
          fileReads.mockClear();
          expect((await fileRequest(reader.token)).status).toBe(404);
          // This reader has already seen the post. Check the actual follow
          // document again in the first batch. Only then read the attachment.
          expect(paths().map(batch => batch.length)).toEqual([3, 5]);
          expect(paths()[0]).toContain('beta2Accounts/' + reader.uid + '/following/' + owner.uid);
          expect(paths()[1]).toContain('beta2Media/' + asset.id);
          expect(storageReads).toBe(stored);
        } finally { await blocked.delete(); }
      } finally { fileReads.mockRestore(); }
      const postPath = `/v1/posts/${id}`;
      const requestPost = (token: string, method = 'GET', path = postPath) =>
        app.request(path, { method, headers: { authorization: `Bearer ${token}` } });
      expect((await app.request(postPath, { method: 'DELETE' })).status).toBe(401);
      expect(await (await requestPost(reader.token)).json()).toMatchObject({
        canDelete: false, photoDescriptions: ['Đèn lồng bên sông'], photoSize: { width: 640, height: 480 },
      });
      expect((await submitPhoto(['Khác'])).status).toBe(409);
      expect((await requestPost(reader.token, 'DELETE')).status).toBe(404);
      const mediaPath = postPath + '/media/' + asset.id;
      const accept = 'application/vnd.tripmate.post+json';
      const metadata = (path = mediaPath) => app.request(path, { headers: { authorization: `Bearer ${reader.token}`, accept } });
      expect(photo.headers.get('x-tripmate-post')).toBe(accept);
      const parent = await metadata();
      expect(parent.headers.get('content-type')).toContain(accept);
      expect(parent.headers.get('vary')).toContain('Accept');
      expect(parent.headers.get('cache-control')).toContain('no-store');
      expect(await parent.json()).toEqual(await (await requestPost(reader.token)).json());
      expect((await metadata(postPath + '/media/unrelated-media')).status).toBe(404);
      const authorPath = '/v1/profiles/'+ownerHandle;
      const profileRead = (token: string) => requestPost(token, 'GET', authorPath);
      const authorReads = vi.spyOn(db,'getAll');
      try {
        expect(await (await profileRead(reader.token)).json()).toMatchObject({handle:ownerHandle,following:true});
        const batchPaths = authorReads.mock.calls.map(args => args.map(ref =>
          ref && typeof ref === 'object' && 'path' in ref ? ref.path : ''));
        expect(batchPaths).toContainEqual([
          'members/'+owner.uid, 'beta2Accounts/'+reader.uid+'/following/'+owner.uid,
          'beta2Accounts/'+reader.uid+'/blocks/'+owner.uid, 'beta2Accounts/'+owner.uid+'/blocks/'+reader.uid,
        ]);
      } finally { authorReads.mockRestore(); }
      expect(await (await profileRead(owner.token)).json()).toMatchObject({following:false});
      const anonymousProfile = await createAuthority({publicBrowsing:true}).request(authorPath);
      expect(await anonymousProfile.json()).toMatchObject({following:false});
      for (const [from,to] of [[owner,reader],[reader,owner]]) {
        const block = db.doc('beta2Accounts/'+from.uid+'/blocks/'+to.uid);
        await block.set({blocked:true});
        try { expect((await profileRead(reader.token)).status).toBe(404); }
        finally { await block.delete(); }
      }
      const authorMember = db.doc('members/'+owner.uid);
      await authorMember.update({enabled:false});
      try { expect((await profileRead(reader.token)).status).toBe(404); }
      finally { await authorMember.update({enabled:true}); }
      const fingerprint = () => app.request(mediaPath, {headers:{
        authorization: 'Bearer ' + reader.token, accept: 'application/vnd.tripmate.photo-check+json',
      }});
      const opening = (token = reader.token) => app.request(mediaPath, {headers:{
        authorization: 'Bearer ' + token, accept: 'application/vnd.tripmate.photo-opening+json',
      }});
      const priorReads = storageReads;
      const openingBatch = vi.spyOn(db, 'getAll');
      const checked = await opening();
      try {
        expect(openingBatch).toHaveBeenCalledTimes(1);
        const paths = openingBatch.mock.calls[0].map(ref => ref && typeof ref === 'object' && 'path' in ref ? ref.path : '');
        expect(paths).toEqual(expect.arrayContaining([
          'members/' + reader.uid, 'beta2Posts/' + id,
          'beta2Media/' + asset.id, 'members/' + owner.uid,
          'beta2Accounts/' + reader.uid + '/following/' + owner.uid,
          'beta2Accounts/' + reader.uid + '/blocks/' + owner.uid,
          'beta2Accounts/' + owner.uid + '/blocks/' + reader.uid,
        ]));
      } finally { openingBatch.mockRestore(); }
      expect(checked.headers.get('cache-control')).toContain('no-store');
      expect(checked.headers.get('vary')).toContain('Accept');
      expect(await checked.json()).toEqual({
        post: await (await requestPost(reader.token)).json(), mediaId:asset.id,
        photo:{bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')},
      });
      expect(storageReads).toBe(priorReads);
      expect((await opening(outsider.token)).status).toBe(404);
      const attachment = db.doc('beta2Media/' + asset.id);
      await attachment.update({retiring:true});
      try { expect((await opening()).status).toBe(404); } finally { await attachment.update({retiring:false}); }
      // Followers-only access must never enable album reuse.
      expect((await fingerprint()).headers.get('content-type')).toContain('image/webp');
      const follow = db.doc(`beta2Accounts/${reader.uid}/following/${owner.uid}`);
      const relationship = (await follow.get()).data();
      expect(relationship).toBeDefined();
      const routes = [postPath, postPath + '/comments', mediaPath];
      const member = db.doc('members/' + reader.uid);
      const original = (await member.get()).data()!;
      try {
        for (const invalid of [null, {enabled:false}, {enabled:true,status:'disabling'}, {enabled:true,sandboxSynthetic:true}]) {
          if (invalid) await member.set(invalid);
          else await member.delete();
          expect((await metadata()).status).toBe(403);
          expect((await fingerprint()).status).toBe(403);
          expect((await opening()).status).toBe(403);
          for (const target of routes) {
            const response = await requestPost(reader.token, 'GET', target);
            expect(response.status).toBe(403);
            expect(await response.json()).toEqual({code:'account-unavailable', retryable: false, requestId: expect.any(String)});
          }
        }
      } finally { await member.set(original); }
      const queries = vi.spyOn(db, 'getAll');
      try {
        for (const target of routes) {
          queries.mockClear();
          expect((await requestPost(reader.token, 'GET', target)).status).toBe(200);
          const expected = [member.path, 'beta2Posts/'+id, follow.path];
          if (target !== mediaPath) {
            expected.push('beta2Accounts/'+owner.uid, authorMember.path,
              'beta2Accounts/'+reader.uid+'/blocks/'+owner.uid, 'beta2Accounts/'+owner.uid+'/blocks/'+reader.uid);
            expect(queries).toHaveBeenCalledTimes(1);
          }
          expect(queries.mock.calls[0].map(ref => ref && typeof ref === 'object' && 'path' in ref ? ref.path : '').sort()).toEqual(expected.sort());
        }
        const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now()+121_000);
        try {
          queries.mockClear();
          expect((await fileRequest(reader.token)).status).toBe(200);
          const calls = queries.mock.calls.map(args => args.map(ref =>
            ref && typeof ref === 'object' && 'path' in ref ? ref.path : ''));
          expect(calls[0]).toEqual([member.path, 'beta2Posts/'+id]);
          expect(calls[1]).toEqual([follow.path]);
        } finally { clock.mockRestore(); }
      } finally { queries.mockRestore(); }
      // Exercise public metadata after the restricted photo assertions:
      // reading a public post seeds the server's author lookup hint.
      const record = db.doc('beta2Posts/'+id);
      const visibility = (await record.get()).get('visibility');
      // An author can open their own followers-only and private tiles.
      // Count SDK batches separately from the set of document paths.
      const ownReads = vi.spyOn(db, 'getAll');
      const ownPaths = () => ownReads.mock.calls.map(args => args.map(ref =>
        ref && typeof ref === 'object' && 'path' in ref ? ref.path : ''));
      const storedBefore = storageReads;
      try {
        for (const scope of [visibility, 'private']) {
          await record.update({visibility:scope});
          expect((await requestPost(owner.token)).status).toBe(200);
          ownReads.mockClear();
          const own = await opening(owner.token);
          expect(own.status).toBe(200);
          expect((await own.json()).post).toMatchObject({id,visibility:scope,canDelete:true});
          expect(ownPaths().map(batch => batch.length)).toEqual([4]);
          expect(ownPaths()[0].sort()).toEqual([
            'members/'+owner.uid, 'beta2Accounts/'+owner.uid, record.path, attachment.path,
          ].sort());
          expect((await opening(outsider.token)).status).toBe(404);
          if (scope==='private') expect((await opening(reader.token)).status).toBe(404);
          await attachment.update({retiring:true});
          try { expect((await opening(owner.token)).status).toBe(404); }
          finally { await attachment.update({retiring:false}); }
          await authorMember.update({enabled:false});
          try { expect((await opening(owner.token)).status).toBe(403); }
          finally { await authorMember.update({enabled:true}); }
          const elapsed = vi.spyOn(Date, 'now').mockReturnValue(Date.now()+121_000);
          try {
            ownReads.mockClear();
            expect((await opening(owner.token)).status).toBe(200);
            expect(ownPaths().map(batch => batch.length)).toEqual([2, 2]);
          } finally { elapsed.mockRestore(); }
          expect(storageReads).toBe(storedBefore);
        }
      } finally {
        ownReads.mockRestore();
        await record.update({visibility});
      }
      await record.update({visibility:'public'});
      try {
        // A public listing supplies the public paths. The first subsequent
        // requests must still authorize against fresh documents.
        const guest = createAuthority({ publicBrowsing:true });
        const feed = await guest.request('/v1/community?mode=for-you');
        expect(feed.status).toBe(200);
        expect((await feed.json()).items).toContainEqual(expect.objectContaining({id}));
        const firstReads = vi.spyOn(db, 'getAll');
        const paths = () => firstReads.mock.calls.map(args => args.map(ref =>
          ref && typeof ref === 'object' && 'path' in ref ? ref.path : '').sort());
        const publicPaths = [record.path,'members/'+owner.uid,'beta2Accounts/'+owner.uid];
        try {
          const verify = await guest.request(mediaPath,{headers:{accept:'application/vnd.tripmate.photo-check+json'}});
          expect(verify.status).toBe(200);
          expect(paths()).toEqual([[...publicPaths, 'beta2Media/'+asset.id].sort()]);
          firstReads.mockClear();
          expect((await guest.request(postPath)).status).toBe(200);
          expect(paths()).toEqual([publicPaths.sort()]);
          firstReads.mockClear();
          expect((await guest.request(postPath+'/media/unrelated-media')).status).toBe(404);
          expect(paths()).toEqual([[record.path]]);
          firstReads.mockClear();
          expect((await metadata()).status).toBe(200);
          expect(paths()).toEqual([[...publicPaths,'beta2Media/'+asset.id,member.path,'beta2Accounts/'+owner.uid+'/blocks/'+reader.uid,
            'beta2Accounts/'+reader.uid+'/blocks/'+owner.uid].sort()]);
        } finally { firstReads.mockRestore(); }
        const response = await fingerprint();
        expect(response.headers.get('cache-control')).toContain('no-store');
        expect(await response.json()).toEqual({bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
        const batch = vi.spyOn(db, 'getAll');
        try {
          expect((await fingerprint()).status).toBe(200);
          expect(batch).toHaveBeenCalledTimes(1);
          expect(batch.mock.calls[0].map(ref => ref && typeof ref === 'object' && 'path' in ref ? ref.path : '')).toContain('beta2Media/'+asset.id);
        } finally { batch.mockRestore(); }
        const slot = db.doc('beta2Media/'+asset.id);
        const download = (token = reader.token) => requestPost(token, 'GET', mediaPath);
        const initial = storageReads;
        const lateBlock = db.doc('beta2Accounts/'+owner.uid+'/blocks/'+reader.uid);
        duringDownload = () => lateBlock.set({blocked:true});
        try { expect((await download()).status).toBe(404); }
        finally { duringDownload = undefined; await lateBlock.delete(); }
        await record.update({heartCount:1});
        expect((await (await metadata()).json()).heartCount).toBe(1);
        const warmReads = vi.spyOn(db, 'getAll');
        try {
          expect((await download()).status).toBe(200);
          expect(warmReads).toHaveBeenCalledTimes(1);
          const refs = warmReads.mock.calls[0].map(ref => ref && typeof ref === 'object' && 'path' in ref ? ref.path : '');
          expect(refs).not.toContain('beta2Accounts/'+reader.uid+'/hearts/'+id);
          expect(refs).toContain(slot.path);
        } finally {
          warmReads.mockRestore();
          await record.update({heartCount:0});
        }
        const guestReads = vi.spyOn(db,'getAll');
        try {
          const file = await guest.request(mediaPath);
          expect(file.headers.get('server-timing')).toMatch(/^app;dur=\d+, access;dur=\d+, file;dur=\d+, recheck;dur=\d+$/);
          expect(file.status).toBe(200);
          expect(Buffer.from(await file.arrayBuffer()).equals(bytes)).toBe(true);
          const batches = guestReads.mock.calls.map(args => args.map(ref =>
            ref && typeof ref === 'object' && 'path' in ref ? ref.path : '').sort());
          expect(batches).toEqual([[...publicPaths,slot.path].sort()]);
          const clock = vi.spyOn(Date,'now').mockReturnValue(Date.now()+121_000);
          try {
            guestReads.mockClear();
            expect((await guest.request(mediaPath,{headers:{accept:'application/vnd.tripmate.photo-check+json'}})).status).toBe(200);
            expect(guestReads).toHaveBeenCalledTimes(2);
          } finally { clock.mockRestore(); }
        } finally { guestReads.mockRestore(); }
        expect((await guest.request(postPath+'/media/unrelated-media')).status).toBe(404);
        expect(storageReads).toBe(initial + 1);
        await record.update({visibility:'private'});
        try {
          const denied = await guest.request(mediaPath);
          expect(denied.status).toBe(404);
          expect(denied.headers.get('server-timing')).toBeNull();
        } finally { await record.update({visibility:'public'}); }
        // Observing the private scope evicts the public album. The denial
        // reads no bytes. Republishing must fetch once, then share again.
        expect(storageReads).toBe(initial + 1);
        for (const token of [reader.token, owner.token, reader.token]) {
          const file = await download(token);
          expect(storageReads).toBe(initial + 2);
          expect(file.headers.get('cache-control')).toContain('no-store');
          expect(Buffer.from(await file.arrayBuffer()).equals(bytes)).toBe(true);
        }
        const ban = db.doc('beta2Accounts/'+owner.uid+'/blocks/'+reader.uid);
        await ban.set({blocked:true});
        try { expect((await download()).status).toBe(404); }
        finally { await ban.delete(); }
        await slot.update({sha256:'0'.repeat(64)});
        try { expect((await download()).status).toBe(422); }
        finally { await slot.update({sha256:createHash('sha256').update(bytes).digest('hex')}); }
        await slot.update({retiring:true});
        try {
          expect((await guest.request(mediaPath)).status).toBe(404);
          expect((await fingerprint()).status).toBe(404);
          expect((await opening()).status).toBe(404);
          expect((await download()).status).toBe(404);
        }
        finally { await slot.update({retiring:false}); }
      } finally { await record.update({visibility}); }
      // Change access after the initial authorization and before storage returns.
      const during = async (change: () => Promise<unknown>, read: () => Promise<Response> | Response, reset: () => Promise<unknown>) => {
        const count = storageReads;
        duringDownload = change;
        try {
          const response = await read();
          expect(storageReads).toBe(count + 1);
          expect.soft(response.status).toBe(404);
          expect.soft(response.headers.get('content-type')).not.toContain('image/webp');
        } finally { duringDownload = undefined; await reset(); }
      };
      const binary = () => requestPost(reader.token, 'GET', mediaPath);
      await during(() => follow.delete(), binary, () => follow.set(relationship!));
      await during(() => record.update({withdrawn:true}), binary, () => record.update({withdrawn:false}));
      await during(() => member.update({enabled:false}), binary, () => member.set(original));
      const media = db.doc('beta2Media/'+asset.id);
      await during(() => media.update({retiring:true}), binary, () => media.update({retiring:false}));
      const storyApp = createAuthority({ storiesEnabled: true });
      const storyOperation = randomUUID().replaceAll('-', '').slice(0,20);
      const storySlot = await (await signed(0, storyOperation)).json();
      const publishStory = () => storyApp.request('/v1/stories', {
        method:'POST', headers:{authorization:`Bearer ${owner.token}`,'content-type':'application/json'},
        body:JSON.stringify({operationId:storyOperation, photoId:storySlot.id, caption:'Hội An'}),
      });
      const storyResponse = await publishStory();
      expect(storyResponse.status).toBe(200);
      const story = await storyResponse.json();
      expect((await signed(0, storyOperation)).status).toBe(409);
      expect(await (await publishStory()).json()).toEqual(story);
      const storyDoc = db.doc('beta2Stories/'+story.id);
      const expiresAt = (await storyDoc.get()).data()!.expiresAt;
      const getStory = () => storyApp.request('/v1/stories/'+story.id+'/photo', {headers:{authorization:`Bearer ${reader.token}`}});
      const deny = db.doc('beta2Accounts/'+owner.uid+'/blocks/'+reader.uid);
      await during(() => storyDoc.update({expiresAt:Date.now()-1}), getStory, () => storyDoc.update({expiresAt}));
      await during(() => deny.set({blocked:true}), getStory, () => deny.delete());
      const storyMedia = db.doc('beta2Media/'+storySlot.id);
      await during(() => storyMedia.update({retiring:true}), getStory, () => storyMedia.update({retiring:false}));
      await during(() => storyDoc.update({withdrawn:true}), getStory, () => storyDoc.update({withdrawn:false}));
      const storyReads = vi.spyOn(db,'getAll');
      try {
        expect((await getStory()).status).toBe(200);
        const requests = storyReads.mock.calls.map(args=>args.map(ref=>
          ref && typeof ref === 'object' && 'path' in ref ? ref.path : ''));
        console.log('Story batch sizes', requests.map(batch=>batch.length));
        expect(requests.map(batch=>batch.length)).toEqual([1,1,5,7]);
        expect(requests[2]).toEqual(expect.arrayContaining([storyMedia.path, deny.path]));
        expect(requests[3]).toEqual(expect.arrayContaining([storyDoc.path, storyMedia.path, deny.path, member.path]));
        const count = storageReads;
        await deny.set({blocked:true});
        try {
          expect((await getStory()).status).toBe(404);
          expect(storageReads).toBe(count);
        } finally { await deny.delete(); }
      } finally { storyReads.mockRestore(); }
      const beforePrivate = storageReads;
      for (let i=0;i<2;i++) expect((await requestPost(reader.token, 'GET', mediaPath)).status).toBe(200);
      expect(storageReads).toBe(beforePrivate+2);
      const bookmark = '/v1/saved/post/'+id;
      const setSaved = (enabled:boolean) => app.request(bookmark, {method:'PUT',
        headers:{authorization:`Bearer ${reader.token}`, 'content-type':'application/json'},
        body:JSON.stringify({enabled})});
      const findPost = async (path:string) => {
        const response = await requestPost(reader.token,'GET',path);
        expect(response.status).toBe(200);
        return (await response.json()).items.find((row:{id:string})=>row.id===id);
      };
      const followingFeed = '/v1/community?mode=following';
      const savedList = '/v1/saved?collectionId=default';
      const unavailableSave = {kind:'post',id,collectionId:'default',available:false};
      expect((await setSaved(true)).status).toBe(200);
      const compareSurfaces = async (body:string, description:string) => {
        const detail = await (await requestPost(reader.token)).json();
        const common = {id,body,mediaIds:[asset.id],photoSize:{width:640,height:480},photoDescriptions:[description],placeIds:['hoi-an']};
        expect(detail).toMatchObject(common);
        expect(await findPost(followingFeed)).toMatchObject({...common,author:detail.author});
        expect(await findPost(savedList)).toMatchObject({kind:'post',id,available:true,title:body,
          postPreview:{author:detail.author,placeId:'hoi-an',photo:{id:asset.id,description,count:1,publicPost:false}}});
      };
      await compareSurfaces('Ảnh Hội An','Đèn lồng bên sông');
      const initial = (await record.get()).data()!;
      try {
        await record.update({body:'Phố cổ',photoDescriptions:['Đèn giấy']});
        await compareSurfaces('Phố cổ','Đèn giấy');
      } finally { await record.set(initial); }
      const expectUnavailable = async () => {
        expect(await findPost(followingFeed)).toBeUndefined();
        expect(await findPost(savedList)).toEqual(unavailableSave);
        expect(await (await requestPost(reader.token,'GET',bookmark)).json()).toEqual(unavailableSave);
        expect((await metadata()).status).toBe(404);
        expect((await fingerprint()).status).toBe(404);
        expect((await opening()).status).toBe(404);
        for (const target of routes) {
          const response = await requestPost(reader.token, 'GET', target);
          expect(response.status).toBe(404);
          expect(await response.json()).toEqual({ code: 'unavailable', retryable: false, requestId: expect.any(String) });
        }
        expect((await requestPost(owner.token, 'GET', mediaPath)).status).toBe(200);
      };
      await follow.delete();
      try { await expectUnavailable(); } finally { await follow.set(relationship!); }
      for (const [from, to] of [[reader, owner], [owner, reader]] as const) {
        const block = db.doc(`beta2Accounts/${from.uid}/blocks/${to.uid}`);
        await block.set({ blocked: true });
        try { await expectUnavailable(); } finally { await block.delete(); }
        expect((await requestPost(reader.token, 'GET', mediaPath)).status).toBe(200);
      }
      // A follow cannot substitute for membership when the attached post is group-only.
      const group = db.collection('beta2Threads').doc();
      const originalPost = (await record.get()).data()!;
      expect((await opening(owner.token)).status).toBe(200);
      await group.set({tripId:'qa-trip', people:[reader.uid]});
      try {
        await record.update({visibility:'private', groupId:group.id});
        // A personal path hint cannot authorize a newly group-scoped post.
        expect((await opening(owner.token)).status).toBe(404);
        await group.update({people:[owner.uid, reader.uid]});
        expect((await opening()).status).toBe(200);
        await group.update({people:[owner.uid]});
        expect((await opening()).status).toBe(404);
        expect((await opening(owner.token)).status).toBe(200);
        await group.update({people:[reader.uid]});
        expect((await opening(owner.token)).status).toBe(404);
      } finally {
        await record.set(originalPost);
        await group.delete();
      }
      expect((await (await requestPost(owner.token)).json()).canDelete).toBe(true);
      expect((await opening()).status).toBe(200);
      for (let attempt = 0; attempt < 2; attempt++) {
        expect(await (await requestPost(owner.token, 'DELETE')).json()).toEqual({ ok: true });
      }
      const withdrawnReads = vi.spyOn(db, 'getAll');
      try {
        expect((await opening()).status).toBe(404);
        expect(withdrawnReads).toHaveBeenCalledTimes(1);
        expect(withdrawnReads.mock.calls[0].map(ref => ref && typeof ref === 'object' && 'path' in ref ? ref.path : ''))
          .toEqual(['members/' + reader.uid, 'beta2Posts/' + id]);
      } finally { withdrawnReads.mockRestore(); }
      for (const path of [postPath, postPath + '/comments', postPath + '/media/' + asset.id]) {
        expect((await requestPost(reader.token, 'GET', path)).status).toBe(404);
      }
      expect((await metadata()).status).toBe(404);
      expect((await fingerprint()).status).toBe(404);
      expect((await opening()).status).toBe(404);
      expect((await requestPost(owner.token)).status).toBe(404);

      expect(await findPost(savedList)).toEqual(unavailableSave);
      expect((await setSaved(false)).status).toBe(200);
      expect(await findPost(savedList)).toBeUndefined();

      // A newly posted public album has just been decoded and verified.
      // The first independent viewer must still pass all live access checks.
      const publicIntent = randomUUID().replaceAll('-', '').slice(0, 20);
      const album = await Promise.all([0,1].map(async index => (await signed(index, publicIntent)).json()));
      const start = storageReads;
      const create = await app.request('/v1/community', {
        method: 'POST', headers: { authorization: 'Bearer ' + owner.token, 'content-type': 'application/json' },
        body: JSON.stringify({ operationId: publicIntent, kind: 'photo', body: 'Phố cổ', visibility: 'public',
          placeIds: ['hoi-an'], mediaIds: album.map(item => item.id), guideId: null }),
      });
      expect(create.status).toBe(200);
      const path = '/v1/posts/' + (await create.json()).id;
      const remove = (slot: string) => requestPost(owner.token, 'DELETE', '/v1/media/' + slot);
      const previousDeletes = storageDeletes;
      for (const item of album) expect((await remove(item.id)).status).toBe(409);
      expect(storageDeletes).toBe(previousDeletes);
      const publicAlbum = await requestPost(outsider.token, 'GET', path);
      expect(publicAlbum.status).toBe(200);
      expect(await publicAlbum.json()).not.toHaveProperty('photoSize');
      expect(storageReads).toBe(start + 2);
      for (const item of album) {
        const download = () => requestPost(outsider.token, 'GET', path + '/media/' + item.id);
        const file = await download();
        expect(file.status).toBe(200);
        expect(file.headers.get('cache-control')).toContain('no-store');
        expect(Buffer.from(await file.arrayBuffer()).equals(bytes)).toBe(true);
        const ban = db.doc('beta2Accounts/' + owner.uid + '/blocks/' + outsider.uid);
        await ban.set({ blocked: true });
        try { expect((await download()).status).toBe(404); }
        finally { await ban.delete(); }
      }
      expect(storageReads).toBe(start + 2);
      expect((await requestPost(owner.token, 'DELETE', path)).status).toBe(200);
      expect((await requestPost(outsider.token, 'GET', path + '/media/' + album[1].id)).status).toBe(404);

      // Simulate a cancelled transfer, then move only its ticket into the past.
      const unused = (await (await signed(1)).json()).id;
      const slotRef = db.doc('beta2Media/' + unused);
      const {privateKey} = generateKeyPairSync('ed25519');
      vi.stubEnv('TRIPMATE_MEDIA_SIGNING_KEY',privateKey.export({type:'pkcs8',format:'der'}).toString('base64'));
      const priorDeletes = storageDeletes;
      for (let i=0;i<2;i++) expect((await remove(unused)).status).toBe(200);
      expect(storageDeletes).toBe(priorDeletes+1);
      const past = Date.now() - 3*3600000;
      await slotRef.update({createdAt:past,lastIntentAt:past,removedAt:past+1000});
      for (let i=0;i<2;i++) expect((await remove(unused)).status).toBe(200);
      expect(storageDeletes).toBe(priorDeletes+2);
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
      await getFirebaseAdmin().db.doc(`beta2Accounts/${reader.uid}/following/${owner.uid}`).delete();
    }
  }, 30_000);

  it('keeps explicit initial budgets atomic and detects an activity payment beyond the first 32 manual matches', async ({onTestFinished}) => {
    vi.stubEnv('TRIPMATE_TWO_PARTY_FINANCE','on');
    onTestFinished(()=>{vi.unstubAllEnvs()});
    const headers={'content-type':'application/json', authorization:'Bearer '+owner.token};
    const send=(path:string,body:object)=>app.request('/v1/trips'+path,{method:'POST',headers,body:JSON.stringify(body)});
    const key=()=>randomUUID().replaceAll('-','').slice(0,20);
    const trip={operationId:key(),title:'QA sổ chung',destination:'Đà Lạt',timezone:'Asia/Ho_Chi_Minh',
      startDate:'2027-01-09',endDate:'2027-01-10',initialBudgetVnd:6000000,savedPlaceIds:[]};
    for(const invalid of [-1,0,0.5,1000000001])expect((await send('',{...trip,initialBudgetVnd:invalid})).status).toBe(422);
    const created=await send('',trip);
    expect(created.status).toBe(200);
    const {id}=await created.json();
    const db=getFirebaseAdmin().db;
    const root=db.doc('beta2Trips/'+id);
    const financial=root.collection('financial').doc('current');
    expect((await financial.get()).get('budget.amount')).toBe(6000000);
    await financial.update({'budget.amount':5500000});
    expect((await send('',trip)).status).toBe(200);
    expect((await financial.get()).get('budget.amount')).toBe(5500000);
    const batch=db.batch(),rows=root.collection('expenses');
    const shared={currency:'VND',originalAmount:125000};
    for(let i=0;i<33;i++)batch.create(rows.doc('a'+i),{...shared,...(i%2?{activityId:null}:{})});
    batch.create(rows.doc('z-linked'),{...shared,activityId:'stop1'});
    await batch.commit();
    const payment={...shared,baseRevision:1,operationId:key(),note:'',category:'Ăn uống',visibility:'shared',splitWith:[owner.uid]};
    const record=(body:object)=>send('/'+id+'/expenses',body);
    const warning=await record(payment);
    expect(warning.status).toBe(409);
    expect(await warning.json()).toMatchObject({code:'possible-activity-payment'});
    expect((await rows.get()).size).toBe(34);
    await rows.doc('z-linked').delete();
    expect((await record(payment)).status).toBe(200);
    expect((await record(payment)).status).toBe(200);
    expect((await rows.get()).size).toBe(34);
    expect((await financial.get()).get('actual.VND')).toBe(125000);
  },30000);

  it('creates a saved itinerary atomically, checks ownership and replays the same receipt', async () => {
    const headers = { 'content-type': 'application/json', authorization: `Bearer ${owner.token}` };
    const create = (body: object) => app.request('/v1/trips', { method: 'POST', headers, body: JSON.stringify(body) });
    const key = () => randomUUID().replaceAll('-', '').slice(0, 20);
    const input = {
      operationId: key(), title: 'Miền Trung', destination: 'Hội An', timezone: 'Asia/Ho_Chi_Minh',
      startDate: '2026-12-31', endDate: '2027-01-01', savedPlaceIds: ['hoi-an', 'son-tra'],
      savedSchedule: [{ placeId: 'hoi-an', day: 1 }, { placeId: 'son-tra', day: 2 }],
    };
    expect((await create({...input, endDate: input.startDate})).status).toBe(422);
    expect((await create({...input, savedSchedule: [input.savedSchedule[0],input.savedSchedule[0]]})).status).toBe(422);
    expect((await create({...input, savedPlaceIds: ['hoi-an']})).status).toBe(422);
    const db = getFirebaseAdmin().db;
    const refs = input.savedPlaceIds.map(id => db.doc(`beta2Accounts/${owner.uid}/saved/${id}`));
    await refs[0].set({kind:'place'});
    expect((await create(input)).status).toBe(403);
    const timed={...input,operationId:key(),endDate:input.startDate,savedSchedule:input.savedSchedule.map((slot,i)=>({
      ...slot,day:1,timing:{time:i?'09:20':'08:15',minutes:45},
    }))};
    try {
      vi.stubEnv('VITE_TRIPMATE_COMPANION','off');
      expect((await create(timed)).status).toBe(422);
      vi.stubEnv('VITE_TRIPMATE_COMPANION','on');
      expect((await create(timed)).status).toBe(403);
      await refs[1].set({kind:'place'});
      const one=await create(timed);
      expect(one.status).toBe(200);
      const {id,initial}=await one.json();
      expect(await (await create(timed)).json()).toEqual({id});
      const changed={...timed.savedSchedule[1],timing:{time:'09:30',minutes:45}};
      expect((await create({...timed,savedSchedule:[timed.savedSchedule[0],changed]})).status).toBe(409);
      const opened=await (await app.request('/v1/trips/'+id,{headers})).json();
      expect(initial).toEqual(opened);
      expect(opened.activities).toMatchObject([
        {placeId:'hoi-an',date:input.startDate,time:'08:15',visit:{minutes:45}},
        {placeId:'son-tra',date:input.startDate,time:'09:20',visit:{minutes:45}},
      ]);
    } finally { vi.unstubAllEnvs() }
    for (const dated of [true,false]) {
      const body = dated ? input : {...input, operationId:key(), startDate:null, endDate:null};
      const result = await create(body);
      expect(result.status).toBe(200);
      const {id, initial} = await result.json();
      expect(await (await create(body)).json()).toEqual({id});
      const plan = await (await app.request('/v1/trips/'+id,{headers})).json();
      expect(initial).toEqual(plan);
      expect(plan.activities).toMatchObject(dated ? [
        {placeId:'hoi-an',date:'2026-12-31',time:null}, {placeId:'son-tra',date:'2027-01-01',time:null},
      ] : [{placeId:'hoi-an',dayIndex:1,date:null}, {placeId:'son-tra',dayIndex:2,date:null}]);
    }
  });

  it('imports a custom first location exactly once and rejects ambiguous places', async () => {
    const headers = { 'content-type': 'application/json', authorization: `Bearer ${owner.token}` };
    const input = {
      operationId: randomUUID().replaceAll('-', '').slice(0, 20), title: 'Chuyến đi Đà Nẵng', destination: 'Đà Nẵng', timezone: 'Asia/Ho_Chi_Minh',
      startDate: null, endDate: null, savedPlaceIds: [], firstLocation: ' Chợ đêm Sơn Trà ',
    };
    const create = (body: object) => app.request('/v1/trips', { method: 'POST', headers, body: JSON.stringify(body) });
    expect((await create({ ...input, firstPlaceId: 'hoi-an' })).status).toBe(422);
    const result = await create(input);
    expect(result.status).toBe(200);
    const { id } = await result.json();
    expect(await (await create(input)).json()).toEqual({ id });
    const plan = await (await app.request('/v1/trips/' + id, { headers })).json();
    expect(plan.activities).toHaveLength(1);
    expect(plan.activities[0]).toMatchObject({ title: 'Chợ đêm Sơn Trà', location: 'Chợ đêm Sơn Trà', dayIndex: 1, date: null, placeId: null });
  });

  it('accepts a companion suggestion once and only with planning rights', async () => {
    const key = () => randomUUID().replaceAll('-', '').slice(0, 20);
    const call = (client: Client, path: string, body?: object, method = body ? 'POST' : 'GET') => app.request(path, {
      method, headers: { 'content-type': 'application/json', authorization: `Bearer ${client.token}` },
      body: body && JSON.stringify(body),
    });
    const checked = async (result: Response) => {
      expect(result.status, await result.clone().text()).toBe(200);
      return result.json();
    };
    const created = await checked(await call(owner, '/v1/trips', {
      operationId: key(), title: 'Chuyến đi Hội An', destination: 'Hội An', timezone: 'Asia/Ho_Chi_Minh',
      startDate: '2026-12-11', endDate: '2026-12-13', savedPlaceIds: [],
    }));
    const path = `/v1/trips/${created.id}`;
    const admin = getFirebaseAdmin();
    await admin.db.doc(`beta2Trips/${created.id}/grants/${reader.uid}`).set({ role: 'COMPANION', state: 'ACTIVE', expiresAt: null });
    const suggest = { action: 'suggest', operationId: key(), baseRevision: 1, placeId: 'hoi-an' };
    for (let i = 0; i < 2; i++) await checked(await call(reader, path + '/apply', suggest));
    const duplicate = await call(owner, path + '/apply', {...suggest, operationId:key()});
    expect(duplicate.status).toBe(409);
    expect(await duplicate.json()).toMatchObject({code:'suggestion-pending'});
    await admin.db.doc('beta2Trips/'+created.id+'/pendingPlaces/hoi-an').delete();
    expect((await call(reader, path + '/apply', {...suggest, operationId:key()})).status).toBe(409);
    const pending = await checked(await call(owner, path + '/suggestions'));
    expect(pending.items).toHaveLength(1);
    expect(pending.items[0].status).toBe('pending');
    expect((await checked(await call(owner, path + '/suggestions?status=pending'))).items).toEqual(pending.items);
    expect((await checked(await call(owner, path))).activities).toEqual([]);
    expect((await call(owner, '/v1/operations/' + suggest.operationId)).status).toBe(404);
    expect((await call(reader, '/v1/operations/' + suggest.operationId)).status).toBe(200);
    const accept = { action: 'accept-suggestion', operationId: key(), baseRevision: 1, suggestionId: pending.items[0].id };
    expect((await call(reader, path + '/apply', accept)).status).toBe(403);
    for (let i = 0; i < 2; i++) await checked(await call(owner, path + '/apply', accept));
    expect((await call(owner, path + '/apply', { ...accept, operationId: key(), baseRevision: 2 })).status).toBe(404);
    const plan = await checked(await call(reader, path));
    expect(plan.activities).toHaveLength(1);
    expect(plan.activities[0]).toMatchObject({ placeId: 'hoi-an', date: null, dayIndex: null });
    expect((await checked(await call(reader, path + '/suggestions'))).items[0].status).toBe('accepted');
    expect((await checked(await call(reader, path + '/suggestions?status=pending'))).items).toEqual([]);
    const grant = admin.db.doc(`beta2Trips/${created.id}/grants/${reader.uid}`);
    await grant.update({role:'VIEWER'});
    expect((await call(reader, path + '/suggestions?status=pending')).status).toBe(404);
    const next = {...suggest, operationId:key(), baseRevision:2};
    expect((await call(reader, path + '/apply', next)).status).toBe(403);
    await grant.update({role:'COMPANION'});
    const concurrent = await Promise.all([reader,owner].map(client =>
      call(client, path + '/apply', {...next, operationId:key()})));
    expect(concurrent.map(r=>r.status).sort()).toEqual([200,409]);
    const queue = await checked(await call(owner, path + '/suggestions?status=pending'));
    expect(queue.items).toHaveLength(1);
    await grant.update({role:'EDITOR'});
    const approve = {...accept, suggestionId:queue.items[0].id, operationId:key()};
    expect((await call(reader, path + '/apply', approve)).status).toBe(409);
    // Same place again requires the existing stop ID, even on the latest revision.
    for(const repeatOf of [undefined, key()]){
      const refused = await call(reader, path + '/apply', {...approve, operationId:key(), baseRevision:2, repeatOf});
      expect(refused.status).toBe(409);
    }
    expect((await checked(await call(owner,path))).activities).toEqual(plan.activities);
    const race = await Promise.all([reader, owner].map(client => call(client, path + '/apply', {
      ...approve, operationId:key(), baseRevision:2, repeatOf:plan.activities[0].id,
    })));
    expect(race.map(result=>result.status).sort()).toEqual([200,409]);
    const finalPlan = await checked(await call(owner, path));
    expect(finalPlan.activities).toHaveLength(2);
    expect(finalPlan.trip.revision).toBe(3);
    await grant.update({ role: 'COMPANION' });
    const custom = { action: 'suggest', operationId: key(), baseRevision: 3, location: 'Chợ  đêm An Hội' };
    await checked(await call(reader, path + '/apply', custom));
    await checked(await call(reader, path + '/apply', custom));
    expect((await call(owner, path + '/apply', { ...custom, location:'chợ đêm an hội', operationId:key() })).status).toBe(409);
    const result = async (actor: Client) => (await checked(await call(actor, path + '/suggestions'))).items.find(
      (item: { title:string }) => item.title === 'Chợ đêm An Hội');
    const candidate = await result(owner);
    expect(candidate).toMatchObject({ placeId:null, votes:0, supported:false });
    const vote = { action:'vote', baseRevision:3, suggestionId:candidate.id, operationId:key(), support:true };
    await checked(await call(reader, path + '/apply', vote));
    await checked(await call(reader, path + '/apply', {...vote,operationId:key()}));
    expect(await result(reader)).toMatchObject({ votes:1, supported:true });
    expect(await result(owner)).toMatchObject({ votes:1, supported:false });
    expect(await result(reader)).not.toHaveProperty('uid');
    await checked(await call(reader, path + '/apply', {...vote, support:false, operationId:key()}));
    expect((await result(owner)).votes).toBe(0);
    const schedule = {...approve, operationId:key(), suggestionId:candidate.id, day:2, time:'19:30', baseRevision:3};
    expect((await call(reader, path + '/apply', schedule)).status).toBe(403);
    expect((await call(owner, path + '/apply', {...schedule,day:4})).status).toBe(422);
    await checked(await call(owner, path + '/apply', schedule));
    await checked(await call(owner, path + '/apply', schedule));
    expect(await result(reader)).toMatchObject({status:'accepted', stop:{date:'2026-12-12',time:'19:30'}});
    expect((await checked(await call(owner, path))).activities).toHaveLength(3);
    expect((await call(reader, path + '/apply', {...vote,baseRevision:4,operationId:key()})).status).toBe(404);
    expect((await checked(await call(reader, path + '/suggestions?status=pending'))).items).toEqual([]);
  }, 30_000); // Includes two concurrent Firestore transactions and conflict retries.

  it('prevents stale private journal writes and checks grants again on replay', async () => {
    const { db } = getFirebaseAdmin();
    const id = randomUUID();
    const trip = db.doc('beta2Trips/' + id);
    const grant = trip.collection('grants').doc(reader.uid);
    const entry = db.doc(`beta2Accounts/${reader.uid}/memories/${id}`);
    await trip.set({ ownerUid: owner.uid, state: 'OPEN', timezone: 'Asia/Ho_Chi_Minh' });
    await grant.set({ role: 'COMPANION', state: 'ACTIVE' });
    await entry.set({ tripId:id, stopId:'walk', title:'Bờ sông', placeId:null, visitedAt:Date.now(), note:'', mediaIds:[] });
    const request = (actor: Client, note?: string, baseRevision?: number) => app.request('/v1/memories/' + id, {
      method:note === undefined ? 'GET' : 'PUT',
      headers: { authorization: 'Bearer ' + actor.token, 'content-type':'application/json' },
      body:note === undefined ? undefined : JSON.stringify({note,mediaIds:[],baseRevision}),
    });
    expect((await request(owner)).status).toBe(404);
    expect((await request(outsider,'unauthorized',1)).status).toBe(404);
    expect((await (await request(reader)).json()).revision).toBe(1);
    const writes = await Promise.all([request(reader,'morning',1),request(reader,'evening',1)]);
    expect(writes.map(r=>r.status).sort()).toEqual([200,409]);
    expect(await writes.find(r=>r.status===409)!.json()).toMatchObject({code:'conflict',currentRevision:2});
    const latest = await (await request(reader)).json();
    expect(latest.revision).toBe(2);
    expect(await (await request(reader, latest.note,1)).json()).toEqual(latest);
    expect((await request(reader,'stale legacy editor')).status).toBe(409);
    expect((await request(reader,'merged',2)).status).toBe(200);
    expect((await request(reader,latest.note,1)).status).toBe(409);
    expect((await entry.get()).data()).toMatchObject({note:'merged',revision:3});
    await grant.update({role:'VIEWER'});
    expect((await request(reader)).status).toBe(404);
    expect((await request(reader,'merged',2)).status).toBe(404);
    expect((await request(reader,'another note',3)).status).toBe(404);
  }, 30_000);

  it('reclaims a cancelled trip slot without sharing object keys, tickets or deletion rights', async () => {
    const { db } = getFirebaseAdmin();
    const id = randomUUID();
    const trip = db.doc('beta2Trips/' + id);
    await trip.set({ ownerUid: owner.uid, state: 'OPEN', timezone: 'Asia/Ho_Chi_Minh' });
    const grant = trip.collection('grants').doc(reader.uid);
    await grant.set({ role: 'COMPANION', state: 'ACTIVE' });
    const headers = (actor: Client) => ({ authorization: 'Bearer ' + actor.token, 'content-type': 'application/json' });
    const reserve = (actor: Client, index = 19) => app.request('/v1/media/upload-intent', {
      method: 'POST', headers: headers(actor), body: JSON.stringify({
        scope: 'trip', targetId: id, index, mime: 'image/webp', bytes: 1024, sha256: 'a'.repeat(64),
      }),
    });
    const remove = (actor: Client, key: string) => app.request('/v1/media/' + key, { method: 'DELETE', headers: headers(actor) });
    const media = (key: string) => db.doc('beta2Media/' + key);
    const quota = (actor: Client) => db.doc('beta2Accounts/' + actor.uid + '/mediaQuota/' + new Date().toISOString().slice(0,10));
    const original = globalThis.fetch;
    const deletes: string[] = [];
    let fail = true;
    const { privateKey } = generateKeyPairSync('ed25519');
    vi.stubEnv('TRIPMATE_MEDIA_SIGNING_KEY', privateKey.export({type:'pkcs8',format:'der'}).toString('base64'));
    vi.stubEnv('TRIPMATE_MEDIA_SUPABASE_URL', 'https://storage.example.test');
    vi.stubGlobal('fetch', async (input: URL | string, options?: RequestInit) => {
      if (new URL(String(input)).hostname !== 'storage.example.test') return original(input, options);
      if (options?.method === 'POST') return Response.json({ url: '/upload?token=fixture' });
      if (options?.method === 'DELETE') {
        deletes.push(new Headers(options.headers).get('x-tm-id')!);
        return new Response(null, { status: fail ? 503 : 204 });
      }
      return new Response(null, { status: 404 });
    });
    try {
      expect((await reserve(reader,20)).status).toBe(422);
      const first = await reserve(owner);
      expect(first.status).toBe(200);
      const initial = await first.json();
      expect((await reserve(reader)).status).toBe(409);
      expect((await remove(reader,initial.id)).status).toBe(404);
      expect((await remove(owner,initial.id)).status).toBe(503);
      expect((await reserve(reader)).status).toBe(409);
      fail = false;
      expect((await remove(owner,initial.id)).status).toBe(200);
      expect((await reserve(outsider)).status).toBe(404);
      const before = (await quota(reader).get()).get('count') ?? 0;
      const second = await reserve(reader);
      expect(second.status).toBe(200);
      const next = await second.json();
      expect(next.id).not.toBe(initial.id);
      expect(new URL(next.uploadUrl).pathname).not.toBe(new URL(initial.uploadUrl).pathname);
      expect((await (await reserve(reader)).json()).id).toBe(next.id);
      expect((await quota(reader).get()).get('count')).toBe(before + 1);
      expect((await reserve(owner)).status).toBe(409);
      const past = Date.now() - 3*3600000;
      await media(initial.id).update({createdAt:past,lastIntentAt:past,removedAt:past+1000});
      expect((await remove(owner,initial.id)).status).toBe(200);
      expect((await remove(owner,next.id)).status).toBe(404);
      expect(deletes).toEqual([initial.id,initial.id,initial.id]);
      await grant.update({state:'REVOKED'});
      expect((await reserve(reader)).status).toBe(404);
      expect((await remove(reader,next.id)).status).toBe(200);
      await grant.update({state:'ACTIVE'});
      const attempts = await Promise.all([reserve(reader),reserve(owner)]);
      expect(attempts.map(r=>r.status).sort()).toEqual([200,409]);
      const winner = attempts[0].status === 200 ? reader : owner;
      const current = await attempts.find(r=>r.status===200)!.json();
      expect(new Set([initial.id,next.id,current.id]).size).toBe(3);
      await media(current.id).update({memoryId:'live'});
      expect((await remove(winner,current.id)).status).toBe(409);
      expect((await reserve(winner)).status).toBe(409);
      expect(deletes).not.toContain(current.id);
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  }, 30_000);

  it('rechecks private memory access after storage and isolates the author from trip members', async () => {
    const { db } = getFirebaseAdmin();
    const id = randomUUID();
    const trip = db.doc('beta2Trips/' + id);
    const grant = trip.collection('grants').doc(reader.uid);
    const memory = db.doc(`beta2Accounts/${reader.uid}/memories/${id}`);
    const asset = db.doc('beta2Media/' + id);
    const bytes = await readFile(new URL('../../../apps/web/public/assets/catalog/hoi-an-thumb.webp', import.meta.url));
    await trip.set({ ownerUid: owner.uid, state: 'OPEN', timezone: 'Asia/Ho_Chi_Minh' });
    await grant.set({ role: 'COMPANION', state: 'ACTIVE' });
    await memory.set({ tripId: id, mediaIds: [id], stopId: 'walk', title: 'Bờ sông',
      note: '', placeId: null, visitedAt: Date.now() });
    await asset.set({ scope: 'trip', uid: reader.uid, targetId: id, memoryId: id, bytes: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex') });
    const read = (actor: Client) => app.request(`/v1/memories/${id}/media/${id}`, {
      headers: { authorization: 'Bearer ' + actor.token },
    });
    const originalFetch = globalThis.fetch;
    vi.stubEnv('TRIPMATE_MEDIA_SUPABASE_URL', 'https://storage.example.test');
    vi.stubEnv('TRIPMATE_MEDIA_SUPABASE_KEY', 'sb_secret_test_only');
    let reads = 0;
    let duringRead: (() => Promise<unknown>) | undefined;
    vi.stubGlobal('fetch', async (input: URL | string, options?: RequestInit) => {
      if (new URL(String(input)).hostname !== 'storage.example.test') return originalFetch(input, options);
      reads++;
      await duringRead?.();
      return new Response(bytes, { headers: { 'content-type': 'image/webp', 'content-length': String(bytes.length) } });
    });
    try {
      expect((await read(owner)).status).toBe(404);
      expect((await read(outsider)).status).toBe(404);
      expect(reads).toBe(0);
      const first = await read(reader);
      expect(first.headers.get('cache-control')).toContain('no-store');
      expect(first.status).toBe(200);
      expect(Buffer.from(await first.arrayBuffer()).equals(bytes)).toBe(true);
      duringRead = () => grant.update({ state: 'REVOKED' });
      expect((await read(reader)).status).toBe(404);
      expect((await read(reader)).status).toBe(404);
      expect(reads).toBe(2);
      await grant.update({ state: 'ACTIVE' });
      duringRead = () => memory.update({ mediaIds: [] });
      expect((await read(reader)).status).toBe(404);
      await memory.update({ mediaIds: [id] });
      duringRead = () => db.doc(`beta2Accounts/${owner.uid}/blocks/${reader.uid}`).set({ createdAt: Date.now() });
      expect((await read(reader)).status).toBe(404);
      expect(reads).toBe(4);
      await db.doc(`beta2Accounts/${owner.uid}/blocks/${reader.uid}`).delete();
      // Removed objects may still exist in storage, even without the
      // transient retiring flag. A delayed download must not revive one.
      duringRead = () => asset.update({ removedAt: Date.now() });
      expect((await read(reader)).status).toBe(404);
      duringRead = undefined;
      expect((await read(reader)).status).toBe(404);
      expect(reads).toBe(5);
      await memory.update({ mediaIds: [] });
      const attach = () => app.request('/v1/memories/' + id, {
        method: 'PUT', headers: { authorization: 'Bearer ' + reader.token, 'content-type': 'application/json' },
        body: JSON.stringify({ note: '', mediaIds: [id], baseRevision: 1 }),
      });
      for (const flags of [{ removedAt: Date.now() }, { removedAt: null, retiring: true }]) {
        await asset.update(flags);
        expect((await attach()).status).toBe(422);
        expect(reads).toBe(5);
      }
      expect((await memory.get()).data()?.mediaIds).toEqual([]);
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
      await db.doc(`beta2Accounts/${owner.uid}/blocks/${reader.uid}`).delete();
    }
  }, 30_000);

  it('checks the actual comment and its parent on commit, but does not expose either in the itinerary',async()=>{
    const key=()=>randomUUID().replaceAll('-','').slice(0,20);
    const send=(actor:Client,path:string,body?:object,method=body?'POST':'GET')=>app.request(path,{
      method,headers:{'content-type':'application/json',authorization:'Bearer '+actor.token},
      body:body && JSON.stringify(body),
    });
    const post=await send(owner,'/v1/community',{operationId:key(),body:'Hẹn đi biển',kind:'status',visibility:'public',
      placeIds:['son-tra'],mediaIds:[],guideId:null});
    expect(post.status).toBe(200);
    const {id:postId}=await post.json();
    const location='Cổng phía đông';
    const comment=await send(owner,'/v1/posts/'+postId+'/comments',{operationId:key(),body:'Lời hẹn riêng trong bình luận',
      placeIds:['hoi-an'],placeNames:[location]});
    expect(comment.status).toBe(200);
    const {id:commentId}=await comment.json();
    const placeOrigin={postId,commentId};
    const create={operationId:key(),title:'Miền Trung',destination:'Hội An',timezone:'Asia/Ho_Chi_Minh',
      startDate:null,endDate:null,firstPlaceId:'hoi-an',savedPlaceIds:[],placeOrigin};
    const result=await send(reader,'/v1/trips',create);
    expect(result.status).toBe(200);
    const {id}=await result.json();
    const path='/v1/trips/'+id;
    const apply=(body:object)=>send(reader,path+'/apply',body);
    const suggestion={action:'suggest',operationId:key(),baseRevision:1,location,placeOrigin};
    expect((await apply({...suggestion,location:'Địa chỉ khác'})).status).toBe(404);
    expect((await apply({...suggestion,placeOrigin:{postId}})).status).toBe(404);
    expect((await apply({...suggestion,placeOrigin:{postId,commentId:key()}})).status).toBe(404);
    expect((await apply(suggestion)).status).toBe(200);
    const stop={action:'save-stop',operationId:key(),baseRevision:1,stopId:key(),privateNote:'',placeOrigin,
      fields:{title:location,location,placeId:null,time:null,date:null,dayIndex:null,sharedNote:''}};
    const block=getFirebaseAdmin().db.doc('beta2Accounts/'+owner.uid+'/blocks/'+reader.uid);
    await block.set({enabled:true});
    try{expect((await apply(stop)).status).toBe(404)}finally{await block.delete()}
    expect((await apply(stop)).status).toBe(200);
    expect((await send(owner,'/v1/posts/'+postId,undefined,'DELETE')).status).toBe(200);
    expect((await apply(stop)).status).toBe(200);
    expect((await apply({...stop,operationId:key(),baseRevision:2,stopId:key()})).status).toBe(404);
    expect((await apply({...suggestion,operationId:key(),baseRevision:2})).status).toBe(404);
    expect((await send(reader,'/v1/trips',{...create,operationId:key()})).status).toBe(404);
    const plan=await (await send(reader,path)).json();
    expect(plan.activities).toHaveLength(2);
    expect(plan.trip.revision).toBe(2);
    const root=getFirebaseAdmin().db.doc('beta2Trips/'+id);
    const rows=await root.collection('suggestions').get();
    expect(rows.size).toBe(1);
    const views=JSON.stringify([plan,rows.docs[0].data(),(await root.collection('projections').doc('current').get()).data()]);
    for(const value of [postId,commentId,'Lời hẹn riêng trong bình luận',owner.uid])expect(views).not.toContain(value);
  },30_000);

  it('keeps private costs independent of plan changes without relaxing access or row versions',async()=>{
    const key=()=>randomUUID().replaceAll('-','').slice(0,20);
    const send=(actor:Client,path:string,body?:object,method=body?'POST':'GET')=>app.request(path,{
      method,headers:{'content-type':'application/json',authorization:'Bearer '+actor.token},
      body:body && JSON.stringify(body),
    });
    const created=await (await send(owner,'/v1/trips',{operationId:key(),title:'Hồ',destination:'Đà Lạt',
      timezone:'Asia/Ho_Chi_Minh',startDate:'2026-12-26',endDate:'2026-12-27',savedPlaceIds:[]})).json();
    const path='/v1/trips/'+created.id;
    const root=getFirebaseAdmin().db.doc('beta2Trips/'+created.id);
    const grant=root.collection('grants').doc(reader.uid);
    await grant.set({role:'COMPANION',state:'ACTIVE',expiresAt:null});
    const cost={operationId:key(),baseRevision:1,category:'Ăn uống',visibility:'private',note:'',splitWith:[],
      currency:'VND',originalAmount:125000,independentPrivate:true};
    const stop={action:'save-stop',operationId:key(),baseRevision:1,stopId:'morning',privateNote:'',
      fields:{title:'Ăn sáng',placeId:null,date:'2026-12-26',dayIndex:null,time:'08:15',sharedNote:'',visit:{minutes:60}}};
    const [schedule,expense]=await Promise.all([send(owner,path+'/apply',stop),send(reader,path+'/expenses',cost)]);
    expect([schedule.status,expense.status]).toEqual([200,200]);
    const receipt=await expense.json();
    expect(await (await send(reader,path+'/expenses',cost)).json()).toEqual(receipt);
    const ledger=root.collection('expensePrivate').doc(reader.uid);
    expect((await ledger.get()).data()?.actual.VND).toBe(125000);
    const edit={...cost,operationId:key(),expenseId:receipt.id,expectedVersion:1,originalAmount:90000};
    const attempts=await Promise.all([edit,{...edit,operationId:key(),originalAmount:70000}].map(item=>send(reader,path+'/expenses',item)));
    expect(attempts.map(result=>result.status).sort()).toEqual([200,409]);
    const total=(await ledger.get()).data()?.actual.VND;
    expect(total).toBe(attempts[0].status===200?90000:70000);
    expect((await send(owner,path+'/expenses',edit)).status).toBe(404);
    for(const body of [{...cost,visibility:'shared'},{...edit,expectedVersion:undefined},{...cost,originalAmount:-1},
      {...cost,originalAmount:0},{...cost,originalAmount:'125.000'},{...cost,originalAmount:null}]){
      expect([400,422]).toContain((await send(reader,path+'/expenses',{...body,operationId:key()})).status);
    }
    const remove=(expectedVersion:number)=>send(reader,path+'/expenses/'+receipt.id,
      {operationId:key(),baseRevision:1,visibility:'private',independentPrivate:true,expectedVersion},'DELETE');
    expect((await remove(1)).status).toBe(409);
    expect((await remove(2)).status).toBe(200);
    expect((await ledger.get()).data()?.actual.VND??0).toBe(0);
    expect((await root.get()).data()?.revision).toBe(2);
    expect((await root.collection('plans').doc('current').get()).data()?.revision).toBe(2);
    expect((await root.collection('financial').doc('current').get()).exists).toBe(false);
    vi.stubEnv('TRIPMATE_PRIVATE_ENTRY_VERSION','off');
    try{
      expect((await send(reader,path+'/expenses',{...cost,operationId:key()})).status).toBe(409);
    }finally{vi.unstubAllEnvs()}
    await grant.update({state:'REVOKED'});
    expect((await send(reader,path+'/expenses',cost)).status).toBe(403);
    expect((await send(reader,path+'/expenses',{...cost,operationId:key()})).status).toBe(403);
  },30_000);

  it('preserves exact currency units in budgets, balances, private totals and receipts', async () => {
    const key = () => randomUUID().replaceAll('-', '').slice(0, 20);
    const call = (client: Client, path: string, body?: object, method = body ? 'POST' : 'GET') => app.request(path, {
      method, headers: { 'content-type': 'application/json', authorization: `Bearer ${client.token}` },
      body: body && JSON.stringify(body),
    });
    const checked = async (result: Response) => {
      expect(result.status, await result.clone().text()).toBe(200);
      return result.json();
    };
    const created = await checked(await call(owner, '/v1/trips', {
      operationId: key(), title: 'Chuyến đi Hội An', destination: 'Hội An', timezone: 'Asia/Ho_Chi_Minh',
      startDate: '2026-12-11', endDate: '2026-12-13', savedPlaceIds: [],
    }));
    const path = `/v1/trips/${created.id}`;
    const admin = getFirebaseAdmin();
    await admin.db.doc(`beta2Trips/${created.id}/grants/${reader.uid}`).set({ role: 'EDITOR', state: 'ACTIVE', expiresAt: null });

    const privateExpense = {baseRevision:1,category:'Ăn uống',visibility:'private',note:'Private',splitWith:[]};
    for (const [currency, originalAmount] of [['USD', 0.0000001], ['JPY', 1.00001], ['KWD', 0.0001]]) {
      const invalid = {...privateExpense, operationId:key(), currency, originalAmount};
      const response = await call(reader, path + '/expenses', invalid);
      expect(response.status, String(currency)).toBe(422);
      expect((await response.json()).code).toBe('invalid-currency-amount');
      expect((await call(reader, '/v1/operations/' + invalid.operationId)).status).toBe(404);
    }
    const budget = {operationId:key(),baseRevision:1,currency:'JPY',amount:0.00001};
    expect((await call(owner,path+'/budget',budget,'PUT')).status).toBe(422);
    await checked(await call(owner,path+'/budget',{...budget,currency:'KWD',amount:0.001},'PUT'));
    const shared = {...privateExpense,operationId:key(),baseRevision:2,visibility:'shared',currency:'KWD',originalAmount:0.003};
    const receipt = await checked(await call(owner,path+'/expenses',shared));
    expect(await checked(await call(owner,path+'/expenses',shared))).toEqual(receipt);
    const own = await checked(await call(reader,path+'/expenses',{...privateExpense,operationId:key(),baseRevision:3,currency:'USD',originalAmount:0.29}));
    const privatePath = path+'/expenses/'+own.id+'?visibility=private';
    expect((await call(owner,privatePath)).status).toBe(404);
    expect(await checked(await call(reader,privatePath))).toMatchObject({revision:4,expense:{version:1,originalAmount:0.29}});
    const ledger = await checked(await call(owner,path+'/expenses/overview'));
    expect(ledger).toMatchObject({budget:{amount:0.001,currency:'KWD'},sharedActual:{KWD:3},privateActual:{},actual:{KWD:3}});
    expect(ledger.split).toHaveLength(1);
    expect([1,2]).toContain(ledger.split[0].minorAmount);
    expect(ledger.split[0]).toMatchObject({from:reader.uid,to:owner.uid,currency:'KWD'});
    expect((await checked(await call(reader,path+'/expenses/overview'))).privateActual).toEqual({USD:29});
    const line = path+'/expenses/'+receipt.id+'?visibility=shared';
    const edit = {...shared,expenseId:receipt.id,baseRevision:4,expectedVersion:1,operationId:key(),originalAmount:0.005};
    await checked(await call(reader,path+'/expenses',edit));
    const stale = {...edit,operationId:key(),baseRevision:5,originalAmount:0.003,note:'Tea'};
    expect((await call(owner,path+'/expenses',stale)).status).toBe(409);
    expect(await checked(await call(owner,line))).toMatchObject({revision:5,expense:{originalAmount:0.005,version:2}});
    const removePath = path+'/expenses/'+receipt.id;
    const staleRemoval = {operationId:key(),expectedVersion:1,visibility:'shared',baseRevision:5};
    expect((await call(owner,removePath,staleRemoval,'DELETE')).status).toBe(409);
    expect((await call(owner,removePath,{...staleRemoval,expectedVersion:undefined},'DELETE')).status).toBe(409);
    expect((await call(owner,'/v1/operations/'+staleRemoval.operationId)).status).toBe(404);
    expect((await checked(await call(owner,line))).expense.originalAmount).toBe(0.005);
    const merged = {...stale,expectedVersion:2,operationId:key(),originalAmount:0.005};
    const confirmation = await checked(await call(owner,path+'/expenses',merged));
    expect(await checked(await call(owner,path+'/expenses',merged))).toEqual(confirmation);
    expect((await checked(await call(reader,path+'/expenses/overview'))).sharedActual).toEqual({KWD:5});
    await admin.db.doc(`beta2Trips/${created.id}/grants/${reader.uid}`).delete();
    expect((await call(reader,line)).status).toBe(404);
    expect((await call(reader,privatePath)).status).toBe(404);
    expect((await call(reader,path+'/expenses',edit)).status).toBe(403);
    const confirmedRemoval = {...staleRemoval,operationId:key(),baseRevision:6,expectedVersion:3};
    const removed = await checked(await call(owner,removePath,confirmedRemoval,'DELETE'));
    expect(await checked(await call(owner,removePath,confirmedRemoval,'DELETE'))).toEqual(removed);
    expect((await checked(await call(owner,path+'/expenses/overview'))).sharedActual).toEqual({});
  });

  it('keeps retired stop IDs separate from copies and past check-ins', async () => {
    const key = () => randomUUID().replaceAll('-', '').slice(0, 20);
    const call = (actor: Client, path: string, body?: object) => app.request(path, {
      method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', authorization: `Bearer ${actor.token}` },
      body: body && JSON.stringify({ operationId: key(), ...body }),
    });
    const created = await call(owner, '/v1/trips', {
      title: 'Cuối tuần', destination: 'Hội An', timezone: 'Asia/Ho_Chi_Minh',
      startDate: null, endDate: null, savedPlaceIds: [],
    });
    const id = (await created.json()).id;
    const url = '/v1/trips/' + id;
    const admin = getFirebaseAdmin();
    await admin.db.doc(`beta2Trips/${id}/grants/${reader.uid}`).set({ role: 'EDITOR', state: 'ACTIVE' });
    const save = { action: 'save-stop', operationId: key(), stopId: 'walk', baseRevision: 1, privateNote: 'Ghi chú ban đầu',
      fields: { title: 'Dạo phố', time: null, placeId: null, date: null, dayIndex: 1, sharedNote: '' } };
    const apply = url + '/apply';
    expect((await call(reader, apply, save)).status).toBe(200);
    expect((await call(reader, apply, { action: 'check-in', baseRevision: 2, stopId: save.stopId })).status).toBe(200);
    const remove = { action: 'remove-stop', operationId: key(), baseRevision: 2, stopId: save.stopId };
    expect((await call(owner, apply, remove)).status).toBe(200);
    expect((await call(owner, apply, remove)).status).toBe(200);
    expect((await call(reader, apply, save)).status).toBe(200);
    const retry = { ...save, baseRevision: 3, operationId: key(), privateNote: 'Bản sao' };
    expect((await call(reader, apply, retry)).status).toBe(409);
    expect(await (await call(owner, url)).json()).toMatchObject({ trip: { revision: 3 }, activities: [] });
    expect((await call(reader, apply, { ...retry, operationId: key(), stopId: 'copy' })).status).toBe(200);
    expect(await (await call(reader, url + '/private')).json()).toMatchObject({
      visited: ['walk'], stopNotes: { walk: 'Ghi chú ban đầu', copy: 'Bản sao' },
    });
    expect(await (await call(owner, url + '/private')).json()).toMatchObject({ visited: [], stopNotes: {} });
  });

  it('rejects a draft from a different calendar mode even after rebasing the revision', async () => {
    const write = (url: string, body: object) => app.request(url, {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${owner.token}` },
      body: JSON.stringify({ operationId: randomUUID().replaceAll('-', '').slice(0, 20), ...body }),
    });
    const created = await write('/v1/trips', {
      title: 'Hội An', destination: 'Hội An', timezone: 'Asia/Ho_Chi_Minh',
      startDate: null, endDate: null, savedPlaceIds: [],
    });
    expect(created.status).toBe(200);
    const url = '/v1/trips/' + (await created.json()).id;
    const save = (baseRevision: number, date: string | null, dayIndex: number | null) => write(url + '/apply', {
      action: 'save-stop', stopId: 'walk', baseRevision, privateNote: 'Ghi chú riêng',
      fields: { title: 'Dạo phố', time: '08:20', placeId: null, date, dayIndex, sharedNote: '' },
    });
    const date = '2026-12-14';
    expect((await save(1, date, null)).status).toBe(422);
    expect((await save(1, null, 2)).status).toBe(200);
    expect((await write(url + '/apply', { action: 'dates', baseRevision: 2,
      startDate: '2026-12-13', endDate: '2026-12-15' })).status).toBe(200);
    expect((await save(2, null, 2)).status).toBe(409);
    expect((await save(3, null, 2)).status).toBe(422);
    const plan = await app.request(url, { headers: { authorization: `Bearer ${owner.token}` } });
    expect(await plan.json()).toMatchObject({ trip: { revision: 3 }, activities: [{ id: 'walk', date, time: '08:20' }] });
    expect((await save(3, '2026-12-15', null)).status).toBe(200);
  });

  it('finds a preferred trip past the first page, then redacts revoked grants',async()=>{
    const visitor=await actor('long-list');
    const admin=getFirebaseAdmin();
    const trips=admin.db.collection('beta2Accounts/'+visitor.uid+'/trips');
    const id='zz-pref';
    const source=admin.db.doc('beta2Trips/'+id);
    const grant=source.collection('grants').doc(visitor.uid);
    await Promise.all([
      ...Array.from({length:23},(_,i)=>trips.doc('old-'+i).set({})),
      trips.doc(id).set({}),source.set({ownerUid:owner.uid,title:'Đà Lạt',destination:'Đà Lạt',
        timezone:'Asia/Ho_Chi_Minh',revision:1,state:'OPEN',startDate:'2026-12-26',endDate:'2026-12-27'}),
      grant.set({role:'COMPANION',state:'ACTIVE',expiresAt:null}),
    ]);
    const list=async(client:Client)=> (await app.request('/v1/trips?preferred='+id,{
      headers:{authorization:'Bearer '+client.token}
    })).json();
    const first=await list(visitor);
    expect(first.nextCursor).toBeTruthy();
    expect(first.items).toHaveLength(21);
    expect(first.items.at(-1)).toMatchObject({id,available:true,role:'COMPANION'});
    expect(JSON.stringify(await list(outsider))).not.toContain(id);
    await grant.update({state:'REVOKED'});
    expect((await list(visitor)).items.at(-1)).toEqual({id,available:false});
  });

  it('returns the actual overlap on replay and resolves a two-editor race once', async () => {
    const key = () => randomUUID().replaceAll('-', '').slice(0, 20);
    const send = (client:Client,path:string,body?:object)=>app.request(path,{
      method:body?'POST':'GET',headers:{'content-type':'application/json',authorization:'Bearer '+client.token},
      body:body && JSON.stringify(body),
    });
    const created = await (await send(owner,'/v1/trips',{operationId:key(),title:'Đà Lạt',destination:'Đà Lạt',
      timezone:'Asia/Ho_Chi_Minh',startDate:'2026-12-26',endDate:'2026-12-27',savedPlaceIds:[]})).json();
    const path = '/v1/trips/'+created.id;
    await getFirebaseAdmin().db.doc('beta2Trips/'+created.id+'/grants/'+reader.uid).set({role:'EDITOR',state:'ACTIVE',expiresAt:null});
    const stop = (stopId:string,time:string,baseRevision:number)=>({
      action:'save-stop',operationId:key(),baseRevision,stopId,privateNote:'',
      fields:{title:stopId,placeId:null,date:'2026-12-26',dayIndex:null,time,sharedNote:'',visit:{minutes:60}},
    });
    expect((await send(owner,path+'/apply',stop('breakfast','08:00',1))).status).toBe(200);
    const input=stop('lake','08:15',2);
    const receipt=await (await send(reader,path+'/apply',input)).json();
    expect(receipt).toMatchObject({revision:3,maxOverlapMinutes:45});
    const race=await Promise.all([send(owner,path+'/apply',stop('lake','09:00',3)),send(reader,path+'/apply',stop('lake','09:15',3))]);
    expect(race.map(r=>r.status).sort()).toEqual([200,409]);
    expect(await (await send(reader,path+'/apply',input)).json()).toEqual(receipt);
    const plan=await (await send(owner,path)).json();
    expect(plan.trip.revision).toBe(4);
    expect(plan.activities).toHaveLength(2);
    expect(plan.activities[1].previousSlot.time).toBe('08:15');
  }, 30_000);

  it('applies planner revisions once, isolates expenses and memories, and publishes an allowlist', async () => {
    const key = () => randomUUID().replaceAll('-', '').slice(0, 20);
    const call = (client: Client, path: string, body?: object, method = body ? 'POST' : 'GET') => app.request(path, {
      method, headers: { 'content-type': 'application/json', authorization: `Bearer ${client.token}` },
      body: body && JSON.stringify(body),
    });
    const checked = async (result: Response) => {
      expect(result.status, await result.clone().text()).toBe(200);
      return result.json();
    };
    const created = await checked(await call(owner, '/v1/trips', {
      operationId: key(), title: 'Chuyến đi Hội An', destination: 'Hội An', timezone: 'Asia/Ho_Chi_Minh',
      startDate: '2026-12-11', endDate: '2026-12-13', savedPlaceIds: [],
    }));
    const path = `/v1/trips/${created.id}`;
    const admin = getFirebaseAdmin();
    await admin.db.doc(`beta2Trips/${created.id}/grants/${reader.uid}`).set({ role: 'EDITOR', state: 'ACTIVE', expiresAt: null });
    const input = {
      action: 'save-stop', operationId: key(), baseRevision: 1, stopId: 'stop-one',
      fields: { title: 'Dạo phố', placeId: 'hoi-an', date: '2026-12-11', time: '00:00', dayIndex: null, sharedNote: 'Public to the group' },
      privateNote: 'Only actor B',
    };
    // Simulate a response lost after the write reached the authority.
    const lostResponse = await call(reader, path + '/apply', input);
    expect(lostResponse.status).toBe(200);
    const retry = await checked(await call(reader, path + '/apply', input));
    expect(retry.revision).toBe(2);
    expect(await checked(await call(reader, `/v1/operations/${input.operationId}`))).toEqual(retry);
    const stale = await call(owner, path + '/apply', { ...input, operationId: key() });
    expect(stale.status).toBe(409);
    expect(await stale.json()).toMatchObject({ code: 'conflict', currentRevision: 2 });
    const plan = await checked(await call(owner, path));
    expect(plan.activities).toHaveLength(1);
    expect(plan.activities[0].time).toBe('00:00');
    expect(JSON.stringify(plan)).not.toContain(input.privateNote);
    expect((await checked(await call(reader, path + '/private'))).stopNotes['stop-one']).toBe(input.privateNote);
    expect((await checked(await call(owner, path + '/private'))).stopNotes).toEqual({});
    const reminder = {action:'reminder', baseRevision:2, operationId:key(), change:{kind:'add',text:'Nhớ thuốc cá nhân'}};
    for (let i=0;i<2;i++) expect((await checked(await call(reader,path+'/apply',reminder))).revision).toBe(2);
    const id = reminder.operationId;
    const updateTask = { ...reminder, operationId:key(), change:{kind:'mark',id,done:true} };
    expect((await call(owner,path+'/apply',updateTask)).status).toBe(404);
    await checked(await call(reader,path+'/apply',updateTask));
    expect(JSON.stringify(await checked(await call(owner,path)))).not.toContain(reminder.change.text);
    expect((await checked(await call(owner,path+'/private'))).reminders).toEqual([]);
    const checkIn = { action: 'check-in', operationId: key(), baseRevision: 2, stopId: 'stop-one' };
    const undoVisit = { ...checkIn, operationId:key(), undoOf:checkIn.operationId };
    await checked(await call(reader, path + '/apply', checkIn));
    expect((await call(owner, path + '/apply', undoVisit)).status).toBe(409);
    for (let i=0;i<2;i++) await checked(await call(reader, path + '/apply', undoVisit));
    expect((await checked(await call(reader,path+'/private'))).visited).not.toContain('stop-one');
    await checked(await call(reader, path + '/apply', {...checkIn,operationId:key()}));
    expect((await call(reader, path + '/apply', {...undoVisit,operationId:key()})).status).toBe(409);
    expect((await checked(await call(reader, `/v1/memories?tripId=${created.id}`))).items).toMatchObject([{ timezone: 'Asia/Ho_Chi_Minh' }]);
    expect((await checked(await call(owner, `/v1/memories?tripId=${created.id}`))).items).toHaveLength(0);
    expect((await checked(await call(reader,path+'/private'))).reminders).toEqual([{id,text:reminder.change.text,done:true}]);
    await checked(await call(reader,path+'/apply',{...reminder,operationId:key(),change:{kind:'remove',id}}));
    expect((await checked(await call(reader,path+'/private'))).reminders).toEqual([]);
    const privateExpense = { operationId: key(), baseRevision: 2, originalAmount: 900000, currency: 'VND', category: 'Ăn uống',
      visibility: 'private', note: 'Private expense', splitWith: [] };
    const savedExpense = await checked(await call(reader, path + '/expenses', privateExpense));
    expect(await checked(await call(reader, '/v1/operations/' + privateExpense.operationId))).toMatchObject({
      operationId: privateExpense.operationId, status: 'confirmed',
    });
    expect((await call(owner, '/v1/operations/' + privateExpense.operationId)).status).toBe(404);
    expect(await checked(await call(reader, path + '/expenses', privateExpense))).toEqual(savedExpense);
    expect((await call(reader, path + '/expenses', { ...privateExpense, originalAmount: 100 })).status).toBe(409);
    expect((await checked(await call(reader, path + '/expenses/overview'))).privateActual.VND).toBe(900000);
    expect((await checked(await call(owner, path + '/expenses/overview'))).actual).toEqual({});
    const shared = await checked(await call(owner, path + '/expenses', { ...privateExpense, originalAmount: 100000, operationId: key(), baseRevision: 3, visibility: 'shared', note: 'Group expense' }));
    const overview = await checked(await call(owner, path + '/expenses/overview'));
    expect(overview.actual.VND).toBe(100000);
    expect(overview.privateActual).toEqual({});
    expect(await checked(await call(reader, path + '/expenses/overview'))).toMatchObject({
      sharedActual: { VND: 100000 }, privateActual: { VND: 900000 },
    });
    expect(overview.split[0]).toMatchObject({ from: reader.uid, to: owner.uid, minorAmount: 50000 });
    await checked(await call(reader, path + '/settlements', { ...overview.split[0], operationId: key() }));
    expect((await checked(await call(owner, path + '/expenses/overview'))).split).toEqual([]);
    const preview = await checked(await call(owner, path + '/share/preview'));
    expect(preview.itinerary[0].placeIds).toEqual(['hoi-an']);
    expect(preview.itinerary[0].stops).toBeUndefined();
    const detailed = await checked(await call(owner, path + '/share/preview?schedule=1'));
    expect(detailed.itinerary[0].stops).toEqual([{ title: 'Dạo phố', time: '00:00', placeId: 'hoi-an' }]);
    expect(JSON.stringify(detailed)).not.toMatch(/Only actor B|Group expense|Private expense|Public to the group|2026-12-11|stop-one/);
    expect(preview).not.toHaveProperty('costRange');
    expect(detailed).not.toHaveProperty('costRange');
    const hidden = await checked(await call(owner,path + '/share/preview?schedule=1&selection=0&revision='+preview.revision));
    expect(hidden).toMatchObject({itinerary:[],cover:null});
    expect(JSON.stringify(hidden)).not.toContain('Dạo phố');
    expect((await call(owner,path + '/share/preview?schedule=1&selection=1&revision=1')).status).toBe(409);
    const opted = await checked(await call(owner,path + '/share/preview?cost=1'));
    expect(opted.costRange).toEqual({ currency: 'VND', min: 0, max: 500000 });
    expect(JSON.stringify(preview)).not.toMatch(/Only actor B|Group expense|Private expense|Public to the group/);
    const publishInput = { operationId: key(), baseRevision: preview.revision, summary: 'Đi bộ quanh phố', tips: 'Dành thời gian ngắm phố', visibility: 'members' };
    expect((await call(owner, path + '/share/guide', { ...publishInput, travelMonth: '2026-13' })).status).toBe(422);
    expect((await call(owner, path + '/share/guide', { ...publishInput, costRange: { currency: 'VND', min: 1, max: 2 } })).status).toBe(422);
    const published = await checked(await call(owner, path + '/share/guide', {
      ...publishInput, travelMonth: '2026-11', confirmCost: opted.costRange,
    }));
    expect(await checked(await call(reader, `/v1/guides/${published.id}`))).toMatchObject({ tier: 'personal', travelMonth: '2026-11', costRange: opted.costRange });
    expect((await call(owner,path + '/share/guide',{...publishInput,operationId:key(),confirmCost:{...opted.costRange,max:1}})).status).toBe(409);
    const release = { ...publishInput, operationId: key(), includeSchedule: true };
    expect((await call(reader, path + '/share/preview?schedule=1')).status).toBe(404);
    expect((await call(reader, path + '/share/guide', release)).status).toBe(404);
    expect((await call(owner, path + '/share/guide', { ...release, baseRevision: 1 })).status).toBe(409);
    for (let attempt = 0; attempt < 2; attempt++) {
      expect(await checked(await call(owner, path + '/share/guide', release))).toEqual(published);
      const visible = await checked(await call(reader, '/v1/guides/' + published.id));
      expect(visible).not.toHaveProperty('costRange');
      expect(visible).toMatchObject({ version: 2, itinerary: detailed.itinerary, summary: release.summary, tips: release.tips });
      expect(JSON.stringify(visible)).not.toMatch(/Only actor B|Group expense|Private expense|Public to the group|2026-12-11|stop-one/);
    }
    const guidePath = '/v1/guides/' + published.id;
    const original = await checked(await call(reader, guidePath));
    const publishRetry = { ...release, operationId: key() };
    expect(await checked(await call(owner, path + '/share/guide', publishRetry))).toEqual(published);
    expect(await checked(await call(reader, guidePath))).toEqual(original);
    expect((await call(owner, path + '/share/guide', { ...publishRetry, tips: 'Changed' })).status).toBe(409);
    const update = { ...release, travelMonth: '2026-12' };
    await Promise.all([key(), key()].map(async operationId => {
      expect(await checked(await call(owner, path + '/share/guide', { ...update, operationId }))).toEqual(published);
    }));
    expect(await checked(await call(reader, guidePath))).toMatchObject({ version: 3, travelMonth: '2026-12' });
    await checked(await call(owner, path + '/share/guide', publishRetry));
    expect(await checked(await call(reader, guidePath))).toMatchObject({ version: 3, travelMonth: '2026-12' });
    await checked(await call(owner, guidePath, undefined, 'DELETE'));
    expect((await call(reader, guidePath)).status).toBe(404);
    await checked(await call(owner, path + '/share/guide', { ...update, operationId: key() }));
    expect(await checked(await call(reader, guidePath))).toMatchObject({ version: 4, travelMonth: '2026-12' });
    await checked(await call(owner, path + '/share/guide', { ...update, visibility: 'public', operationId: key() }));
    expect(await checked(await call(reader, guidePath))).toMatchObject({ version: 5, visibility: 'public' });
    await checked(await call(owner, path + '/share/guide', { ...update, operationId: key() }));
    expect(await checked(await call(reader, guidePath))).toMatchObject({ version: 6, visibility: 'members' });
    const remove = { operationId: key(), baseRevision: 4, visibility: 'shared' };
    await checked(await call(owner, path + `/expenses/${shared.id}`, remove, 'DELETE'));
    expect((await checked(await call(owner, path + '/expenses/overview'))).actual).toEqual({});
    expect((await checked(await call(owner, path + `/expenses/${shared.id}`, remove, 'DELETE'))).revision).toBe(5);
  }, 45_000);

  it('rejects stale expense members without changing the ledger, then accepts the reviewed split once', async () => {
    const key = () => randomUUID().replaceAll('-', '').slice(0, 20);
    async function call(client: Client, path: string, body?: object, status = 200) {
      const response = await app.request(path, {
        method: body ? 'POST' : 'GET',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + client.token },
        body: body && JSON.stringify(body),
      });
      expect(response.status, await response.clone().text()).toBe(status);
      return response.json();
    }
    const { id } = await call(owner, '/v1/trips', {
      operationId: key(), title: 'Chi phí nhóm', destination: 'Hội An', timezone: 'Asia/Ho_Chi_Minh',
      startDate: '2027-01-01', endDate: '2027-01-05', savedPlaceIds: [],
    });
    const url = '/v1/trips/' + id + '/expenses';
    const grant = getFirebaseAdmin().db.doc('beta2Trips/' + id + '/grants/' + reader.uid);
    await grant.set({ role: 'EDITOR', state: 'ACTIVE', expiresAt: null });
    const meal = { operationId: key(), baseRevision: 1, currency: 'VND', originalAmount: 90000, category: 'Ăn uống',
      visibility: 'shared', note: 'Cao lầu', payerUid: reader.uid, splitWith: [owner.uid, reader.uid] };
    const { id: expenseId } = await call(owner, url, meal);
    const initial = await call(owner, url + '/overview');
    expect(initial.sharedActual).toEqual({ VND: 90000 });
    await grant.update({ role: 'COMPANION' });
    const other = { ...meal, operationId: key(), baseRevision: 2, payerUid: owner.uid };
    expect(await call(reader, url, other, 422)).toMatchObject({ code: 'invalid-expense-members' });
    expect(await call(reader, url + '/overview')).toMatchObject({ canManage: false, sharedActual: initial.sharedActual });
    await grant.update({ state: 'REVOKED' });
    const draft = { ...meal, operationId: key(), expenseId, expectedVersion: 1, baseRevision: 2,
      originalAmount: 123000, note: 'Tiền ăn trưa' };
    expect(await call(owner, url, draft, 422)).toMatchObject({ code: 'invalid-expense-members' });
    await call(owner, '/v1/operations/' + draft.operationId, undefined, 404);
    expect(await call(owner, url + '/overview')).toMatchObject({ members: [{ uid: owner.uid }], sharedActual: initial.sharedActual });
    const reviewed = { ...draft, operationId: key(), payerUid: owner.uid, splitWith: [owner.uid] };
    const receipt = await call(owner, url, reviewed);
    expect(await call(owner, url, reviewed)).toEqual(receipt);
    expect(await call(owner, url + '/overview')).toMatchObject({ sharedActual: { VND: 123000 }, split: [] });
    expect(await call(owner, url + '?visibility=shared')).toMatchObject({
      items: [{ id: expenseId, version: 2, originalAmount: 123000, payerUid: owner.uid, splitWith: [owner.uid] }],
    });
  }, 45_000);

  it('keeps minor units by currency, rejects excess precision and isolates private receipts', async () => {
    const key = () => randomUUID().replaceAll('-', '').slice(0, 20);
    const call = async (client: Client, url: string, body?: object, expected = 200) => {
      const response = await app.request(url, {
        method: body ? 'POST' : 'GET',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + client.token },
        body: body && JSON.stringify(body),
      });
      expect(response.status, await response.clone().text()).toBe(expected);
      return response.json();
    };
    const created = await call(owner, '/v1/trips', {
      operationId: key(), title: 'Chi phí', destination: 'Hội An', timezone: 'Asia/Ho_Chi_Minh',
      startDate: '2026-12-11', endDate: '2026-12-13', savedPlaceIds: [],
    });
    const url = '/v1/trips/' + created.id + '/expenses';
    await getFirebaseAdmin().db.doc('beta2Trips/' + created.id + '/grants/' + reader.uid)
      .set({ role: 'EDITOR', state: 'ACTIVE', expiresAt: null });
    const item = { operationId: key(), baseRevision: 1, originalAmount: 0.10, currency: 'USD', category: 'Ăn uống',
      visibility: 'shared', note: 'Tea', splitWith: [] };
    const receipt = await call(owner, url, item);
    expect(await call(owner, url, item)).toMatchObject({ id: receipt.id, operationId: item.operationId });
    await call(owner, url, { ...item, operationId: key(), baseRevision: 2, originalAmount: 0.20 });
    await call(reader, url, { ...item, operationId: key(), baseRevision: 3, currency: 'JPY', originalAmount: 0.5 }, 422);
    const own = { ...item, operationId: key(), baseRevision: 3, currency: 'JPY', originalAmount: 1200, visibility: 'private', note: 'Private meal' };
    await call(reader, url, own);
    await call(reader, url, own);
    const group = await call(owner, url + '/overview');
    expect(group.actual).toEqual({ USD: 30 });
    expect(group.privateActual).toEqual({});
    expect(group.split).toEqual([{ currency: 'USD', minorAmount: 15, from: reader.uid, to: owner.uid }]);
    expect((await call(owner, url + '?visibility=private')).items).toEqual([]);
    expect((await call(reader, url + '?visibility=private')).items).toHaveLength(1);
    expect(await call(reader, url + '/overview')).toMatchObject({
      sharedActual: { USD: 30 }, privateActual: { JPY: 1200 }, split: group.split,
    });
    const edit = { ...item, expenseId: receipt.id, operationId: key(), baseRevision: 4, payerUid: reader.uid };
    await call(owner, url, edit);
    expect((await call(owner, url + '/overview')).split).toEqual([
      { currency: 'USD', minorAmount: 5, from: reader.uid, to: owner.uid },
    ]);
    const legacy = { ...edit, operationId: key(), baseRevision: 5, payerUid: owner.uid };
    await call(owner,url,legacy,409);
    const paidByMe = { ...legacy, operationId:key(), expectedVersion:2 };
    await call(owner, url, paidByMe);
    await call(owner, url, paidByMe);
    expect(await call(owner, url + '/overview')).toMatchObject({ sharedActual: { USD: 30 }, split: group.split });
    expect((await call(owner, url + '?visibility=shared')).items).toContainEqual(
      expect.objectContaining({ id: receipt.id, payerUid: owner.uid }),
    );
  }, 45_000);

  it('binds invites to the recipient, keeps chat separate from grants, and redacts revoked links', async () => {
    const key = () => randomUUID().replaceAll('-', '').slice(0, 20);
    const call = (client: Client, path: string, body?: object, method = body ? 'POST' : 'GET') => app.request(path, {
      method, headers: { 'content-type': 'application/json', authorization: `Bearer ${client.token}` },
      body: body && JSON.stringify(body),
    });
    const checked = async (result: Response) => {
      expect(result.status, await result.clone().text()).toBe(200);
      return result.json();
    };
    const store = getFirebaseAdmin().db;
    const ownerHandle = (await store.doc(`beta2Accounts/${owner.uid}`).get()).data()!.handle;
    const readerHandle = (await store.doc(`beta2Accounts/${reader.uid}`).get()).data()!.handle;
    const { id: threadId } = await checked(await call(owner, '/v1/inbox', { handle: readerHandle }));
    const thread = `/v1/inbox/${threadId}`;
    const waiting = await checked(await call(reader, '/v1/inbox?box=waiting'));
    expect(await checked(await call(reader, '/v1/inbox?box=waiting&openFirst=1'))).not.toHaveProperty('opening');
    expect(await checked(await call(outsider, '/v1/inbox?openFirst=1'))).not.toHaveProperty('opening');
    expect(waiting.items[0]).toMatchObject({ id: threadId, canAccept: true });
    const message = { operationId: key(), messageId: key(), text: 'Tin nhắn kiểm thử', attachment: { type: 'trip', id: tripId } };
    const sent = await checked(await call(owner, thread + '/messages', message));
    expect(await checked(await call(owner, thread + '/messages', message))).toEqual(sent);
    const before = await checked(await call(reader, thread + '/messages'));
    expect(before.items).toHaveLength(1);
    expect(before.items[0].attachment).toEqual({ available: false });
    expect((await checked(await call(owner, '/v1/account/export?group=messages'))).items).toHaveLength(1);
    expect((await checked(await call(reader, '/v1/account/export?group=messages'))).items).toHaveLength(0);
    expect((await call(outsider, thread + '/messages')).status).toBe(404);
    expect((await call(outsider, thread + '/messages?restore=4')).status).toBe(404);
    expect((await call(reader, thread + '/messages?restore=5')).status).toBe(422);
    const older = Array.from({length: 103}, (_, i) =>
      store.doc('beta2Threads/' + threadId + '/messages/z' + String(i).padStart(3, '0')));
    const seed = store.batch();
    older.forEach((doc,i)=>seed.create(doc,{uid: owner.uid, text: 'Old ' + i, createdAt: 1000-i, attachment: null}));
    await seed.commit();
    try {
      const history = async (suffix: string) => checked(await call(reader, thread + '/messages' + suffix));
      const regular = await history('');
      expect(regular.items).toHaveLength(20);
      expect(regular).not.toHaveProperty('restoredPages');
      const restored = await history('?restore=4');
      expect(restored.restoredPages).toBe(4);
      expect(restored.items).toHaveLength(100);
      expect(restored.items.slice(0,20)).toEqual(regular.items);
      expect(restored.items[0].attachment).toEqual({available:false});
      const next = await history('?restore=4&cursor=' + restored.nextCursor);
      expect(next).not.toHaveProperty('restoredPages');
      expect(next.items).toHaveLength(4);
      expect(next.items[0].text).toBe('Old 99');
      expect(next.nextCursor).toBeNull();
    } finally {
      const cleanup = store.batch();
      older.forEach(doc => cleanup.delete(doc));
      await cleanup.commit();
    }
    await checked(await call(reader, thread + '/accept', {}));
    const firstRoom = await checked(await call(reader, '/v1/inbox?box=main&openFirst=1'));
    expect(firstRoom.opening).toEqual({ threadId, messages: before });
    expect(await checked(await call(reader, '/v1/inbox'))).not.toHaveProperty('opening');
    expect((await checked(await call(reader, '/v1/inbox?box=main'))).items).toContainEqual(expect.objectContaining({ id: threadId, pending: false }));

    const outsiderHandle = 'guest-' + key();
    await checked(await call(outsider, '/v1/account/onboarding', { handle: outsiderHandle, displayName: 'Bạn trong nhóm chat', tastes: [] }));
    expect((await call(outsider, '/v1/inbox', { tripId })).status).toBe(404);
    const { id: groupId } = await checked(await call(owner, '/v1/inbox', { tripId }));
    expect(groupId).not.toBe(threadId);
    expect(await checked(await call(owner, '/v1/inbox', { tripId }))).toEqual({ id: groupId });
    const group = `/v1/inbox/${groupId}`;
    expect((await call(outsider, group + '/messages')).status).toBe(404);
    await checked(await call(owner, `${group}/members/${outsiderHandle}`, { enabled: true }, 'PUT'));
    await checked(await call(owner, `${group}/members/${readerHandle}`, { enabled: true }, 'PUT'));
    const outsiderView = await checked(await call(outsider, group));
    expect(outsiderView).toMatchObject({ kind: 'trip', canManage: false });
    expect(outsiderView).not.toHaveProperty('tripId');
    expect((await call(outsider, `/v1/trips/${tripId}`)).status).toBe(404);
    const tripOnly = { ...message, text: '', operationId: key(), messageId: key() };
    const sendTripOnly = () => call(owner, group + '/messages', tripOnly);
    const [firstSend, concurrentRetry] = await Promise.all([sendTripOnly(), sendTripOnly()]);
    const receipt = await checked(firstSend);
    expect(await checked(concurrentRetry)).toEqual(receipt);
    expect(await checked(await sendTripOnly())).toEqual(receipt);
    expect((await call(owner, group + '/messages', { ...tripOnly, text: 'Changed intent' })).status).toBe(409);
    const groupMessages = async (client: Client) => (await checked(await call(client, group + '/messages'))).items;
    expect(await groupMessages(owner)).toHaveLength(1);
    expect((await groupMessages(outsider))[0]).toMatchObject({ attachment: { available: false }, sender: { handle: ownerHandle } });
    expect((await groupMessages(outsider))[0].attachment).toEqual({ available: false });
    expect((await groupMessages(owner))[0].attachment).toMatchObject({ available: true, title: 'Hội An' });
    expect((await call(outsider, `${group}/members/${readerHandle}`, { enabled: false }, 'PUT')).status).toBe(404);
    await expect(getDocFromServer(doc(outsider.store, `beta2Threads/${groupId}`))).rejects.toMatchObject({ code: 'permission-denied' });
    await expect(getDocFromServer(doc(outsider.store, `${path}/plans/current`))).rejects.toMatchObject({ code: 'permission-denied' });

    const pending = { operationId: key(), handle: readerHandle, role: 'COMPANION' };
    const sendInvite = () => call(owner, `/v1/trips/${tripId}/invites`, pending);
    const expiring = await checked(await sendInvite());
    expect(await checked(await sendInvite())).toEqual(expiring);
    const expiringLink = `/v1/invites/${expiring.id}`;
    expect((await checked(await call(reader, expiringLink))).state).toBe('pending');
    await store.doc(`beta2Invites/${expiring.id}`).update({ expiresAt: Date.now() - 1000 });
    for (const result of [await call(reader, expiringLink), await call(reader, expiringLink + '/accept', {})]) {
      expect(result.status).toBe(410);
      expect(await result.json()).toEqual({ code: 'invite-expired', retryable: false, requestId: expect.any(String) });
    }
    expect((await call(outsider, expiringLink)).status).toBe(404);
    expect((await call(reader, `/v1/trips/${tripId}`)).status).toBe(404);

    const queue = `/v1/trips/${tripId}/pending-invites`;
    const outgoing = async () => (await checked(await call(owner,queue))).items;
    expect(await outgoing()).toEqual([]);
    expect((await call(reader,queue)).status).toBe(403);
    const send = (role:string) => call(owner, `/v1/trips/${tripId}/invites`, {
      operationId:key(),handle:readerHandle,role,note:'  Đi ngắm bình minh nhé!  ',
    });
    const competing = await Promise.all([send('EDITOR'),send('COMPANION')]);
    expect(competing.map(r=>r.status).sort()).toEqual([200,409]);
    const stale = await checked(competing.find(r=>r.status===200)!);
    expect(await outgoing()).toMatchObject([{id:stale.id,recipient:{handle:readerHandle}}]);
    const old = '/v1/invites/'+stale.id;
    expect((await call(reader,old+'/cancel',{})).status).toBe(404);
    expect((await call(outsider,old+'/decline',{})).status).toBe(404);
    for (let i=0;i<2;i++) await checked(await call(owner,old+'/cancel',{}));
    expect((await call(reader,old+'/accept',{})).status).toBe(404);
    const second = await checked(await send('COMPANION'));
    const decline = '/v1/invites/'+second.id+'/decline';
    expect((await call(owner,decline,{})).status).toBe(404);
    for (let i=0;i<2;i++) await checked(await call(reader,decline,{}));
    expect(await outgoing()).toEqual([]);
    expect((await call(reader,`/v1/trips/${tripId}`)).status).toBe(404);
    const invitation = await checked(await send('VIEWER'));
    const link = `/v1/invites/${invitation.id}`;
    const wrongIdentity = await call(outsider, link);
    expect(wrongIdentity.status).toBe(404);
    expect(await wrongIdentity.json()).toEqual({ code: 'unavailable', retryable: false, requestId: expect.any(String) });
    expect(await checked(await call(reader, link))).toMatchObject({role:'VIEWER', note:'Đi ngắm bình minh nhé!'});
    // An older deployment could issue two links. Revocation still has to invalidate the second.
    const legacy = store.collection('beta2Invites').doc();
    await legacy.set({...(await store.doc('beta2Invites/'+invitation.id).get()).data(),role:'EDITOR'});
    const inviteHistory = async () => (await checked(await call(reader, '/v1/notifications?mode=all'))).items;
    expect(await inviteHistory()).toContainEqual(expect.objectContaining({href:link.slice(3)}));
    await checked(await call(reader, link + '/accept', {}));
    expect(await outgoing()).toEqual([]);
    expect((await call(owner,link+'/cancel',{})).status).toBe(409);
    expect((await call(reader,link+'/decline',{})).status).toBe(409);
    expect((await send('COMPANION')).status).toBe(409);
    expect(await inviteHistory()).toContainEqual(expect.objectContaining({type:'invite',href:`/trips/${tripId}/planner`}));
    expect(await inviteHistory()).not.toContainEqual(expect.objectContaining({href:link.slice(3)}));
    const roomList = async () => (await checked(await call(reader, '/v1/inbox?box=main'))).items;
    const currentRooms = await roomList();
    expect(currentRooms).toContainEqual(expect.objectContaining({id:groupId, tripId}));
    expect(currentRooms).toContainEqual(expect.objectContaining({id:threadId, kind:'direct'}));
    const personalId = (await checked(await call(reader, '/v1/trips', {
      operationId:key(), title:'Đà Lạt', destination:'Đà Lạt', timezone:'Asia/Ho_Chi_Minh',
      startDate:null, endDate:null, savedPlaceIds:[],
    }))).id;
    const tripsPage = async () => (await checked(await call(reader, '/v1/trips'))).items;
    expect(await tripsPage()).toContainEqual(expect.objectContaining({id:tripId,available:true,role:'VIEWER'}));
    const after = await checked(await call(reader, thread + '/messages'));
    expect(after.items[0].attachment).toMatchObject({ available: true, title: 'Hội An' });
    expect((await groupMessages(reader))[0].attachment).toMatchObject({ available: true, title: 'Hội An' });
    const denied = await call(reader, `/v1/trips/${tripId}/apply`, {
      action: 'remove-stop', operationId: key(), baseRevision: 1, stopId: 'stop',
    });
    expect(denied.status).toBe(403);
    await checked(await call(owner, `/v1/trips/${tripId}/members/${reader.uid}`, { role: null }, 'PUT'));
    expect((await checked(await call(reader, thread + '/messages'))).items[0].attachment).toEqual({ available: false });
    expect((await groupMessages(reader))[0].attachment).toEqual({ available: false });
    expect(await inviteHistory()).not.toContainEqual(expect.objectContaining({type:'invite',href:`/trips/${tripId}/planner`}));
    // Simulate a stale index entry alongside an accessible personal trip.
    const staleIndex = store.doc('beta2Accounts/'+reader.uid+'/trips/'+tripId);
    await staleIndex.set({id:tripId});
    const remaining = await tripsPage();
    expect(remaining).toContainEqual({id:tripId,available:false});
    expect(remaining).toContainEqual(expect.objectContaining({id:personalId,available:true,role:'OWNER'}));
    const combined = await checked(await call(reader, '/v1/inbox?openFirst=1'));
    expect(combined.opening.threadId).toBe(combined.items[0].id);
    expect(combined.opening.messages).toEqual(await checked(await call(reader, '/v1/inbox/'+combined.items[0].id+'/messages')));
    expect(combined.opening.messages.items[0].attachment).toEqual({ available: false });
    const redacted = await roomList();
    const room = redacted.find((item:{id:string})=>item.id===groupId);
    expect(room).toMatchObject({title:'Nhóm chuyến đi'});
    expect(room.tripId).toBeUndefined();
    expect(redacted).toContainEqual(expect.objectContaining({id:threadId, kind:'direct'}));
    const scoped = { groupId, operationId:key(), kind:'status', visibility:'private', body:'@'+outsiderHandle+' @'+outsiderHandle+' mail@'+readerHandle+'.vn', mediaIds:[], placeIds:[], guideId:null };
    expect((await call(owner,'/v1/community',{...scoped,visibility:'public'})).ok).toBe(false);
    expect((await call(owner,'/v1/community',{...scoped,groupId:threadId})).status).toBe(404);
    const {id:scopedId} = await checked(await call(owner,'/v1/community',scoped));
    const board = '/v1/community?groupId=' + groupId;
    const detail = '/v1/posts/' + scopedId;
    const mentions = async (client: Client) => (await checked(await call(client, '/v1/notifications?mode=all'))).items
      .filter((row: {type:string}) => row.type === 'mention');
    expect(await checked(await call(owner,'/v1/community',scoped))).toEqual({id:scopedId});
    expect(await mentions(outsider)).toMatchObject([{href:'/posts/'+scopedId,read:false}]);
    expect(await mentions(reader)).toEqual([]);
    const heart = (actor: Client, enabled:boolean) => call(actor,detail+'/heart',{enabled},'PUT');
    await Promise.all([heart(reader,true),heart(outsider,true)].map(async response=>checked(await response)));
    expect(await checked(await heart(reader,true))).toEqual({hearted:true,heartCount:2});
    expect(await checked(await heart(reader,false))).toEqual({hearted:false,heartCount:1});
    expect(await checked(await call(outsider,detail))).toMatchObject({hearted:true,heartCount:1});
    const share={messageId:key(),operationId:key(),text:'',attachment:{type:'post',id:scopedId}};
    await checked(await call(owner,group+'/messages',share));
    const sharedPost = (await groupMessages(reader))[0].attachment;
    expect(sharedPost).toMatchObject({available:true,type:'post',href:'/posts/'+scopedId});
    expect(sharedPost).not.toHaveProperty('previewId');
    expect((await checked(await call(outsider, board))).items[0]).toMatchObject({ id: scopedId, groupId });
    // A group-scoped profile can be followed by members, without moving
    // the profile's private posts into either general feed.
    const profileRef = store.doc('beta2Profiles/' + ownerHandle);
    const original = (await profileRef.get()).data()!;
    await profileRef.update({ groupId });
    const profilePath = '/v1/profiles/' + ownerHandle;
    try {
      await checked(await call(outsider, profilePath + '/follow', { enabled: true }, 'PUT'));
      expect(await checked(await call(outsider, profilePath))).toMatchObject({ groupId, following: true });
      const hasPost = async (query: string) => (await checked(await call(outsider, '/v1/community?' + query)))
        .items.some((item: { id: string }) => item.id === scopedId);
      expect(await hasPost('handle=' + ownerHandle)).toBe(true);
      expect(await hasPost('mode=following')).toBe(false);
      expect(await hasPost('mode=for-you')).toBe(false);
      expect(await hasPost('mode=following&restore=4')).toBe(false);
      expect(await hasPost('mode=for-you&restore=4')).toBe(false);
      const prefix = '0000-' + key() + '-';
      const samples = Array.from({length: 64}, (_,i) => store.doc('beta2Posts/'+prefix+String(i).padStart(2,'0')));
      const seedFeed = store.batch();
      samples.forEach((ref,i)=>seedFeed.create(ref,{uid:owner.uid,body:'Post '+i,kind:'status',createdAt:900-i,
        visibility:i===31?'private':'followers',placeIds:[],mediaIds:[],withdrawn:i===53}));
      await seedFeed.commit();
      const followingPage = async (suffix:string)=>checked(await call(outsider,'/v1/community?mode=following'+suffix));
      try {
        const first = await followingPage('');
        const second = await followingPage('&cursor='+first.nextCursor);
        const third = await followingPage('&cursor='+second.nextCursor);
        const batch = await followingPage('&restore=2');
        expect(batch.restoredPages).toBe(2);
        expect(batch.items).toEqual([...first.items,...second.items,...third.items]);
        expect(batch.items).toHaveLength(58);
        expect(batch.nextCursor).toBe(third.nextCursor);
        const tail = await followingPage('&restore=2&cursor='+batch.nextCursor);
        expect(tail).not.toHaveProperty('restoredPages');
        expect(tail.items[0].id).toBe(samples[60].id);
        expect((await call(outsider,'/v1/community?mode=following&restore=5')).status).toBe(422);
        await checked(await call(outsider,profilePath+'/follow',{enabled:false},'PUT'));
        expect((await followingPage('&restore=2')).items).toEqual([]);
      } finally {
        const cleanupFeed = store.batch();
        samples.forEach(ref=>cleanupFeed.delete(ref));
        await cleanupFeed.commit();
      }
      await checked(await call(outsider, profilePath + '/follow', { enabled: false }, 'PUT'));
      expect(await checked(await call(outsider, profilePath))).toMatchObject({ following: false });
    } finally {
      await profileRef.set(original);
    }
    await checked(await call(outsider, detail + '/comments', { operationId: key(), body: 'Đã rõ', placeIds: [] }));
    expect((await checked(await call(reader, detail + '/comments'))).items).toHaveLength(1);
    expect((await checked(await call(reader, '/v1/community'))).items.some((item: { id: string }) => item.id === scopedId)).toBe(false);
    const meeting = { messageId:key(), operationId:key(), text:'', attachment:null, placeName:'Quán Mơ & Mây, 12 Bạch Đằng' };
    const sendMeeting = (data: object) => call(owner, group + '/messages', data);
    for (const invalid of [{placeName:' '},{placeName:'a\nb'},{placeName:'A'.repeat(121)},{attachment:share.attachment}]) {
      expect((await sendMeeting({...meeting,...invalid})).status).toBe(422);
    }
    const meetingReceipt = await checked(await sendMeeting(meeting));
    expect(await checked(await sendMeeting(meeting))).toEqual(meetingReceipt);
    expect((await sendMeeting({...meeting,placeName:'Bến tàu'})).status).toBe(409);
    expect((await groupMessages(outsider)).filter((m:{placeName?:string})=>m.placeName===meeting.placeName)).toHaveLength(1);
    const exportedMeetings = async (client:Client) => (await checked(await call(client,'/v1/account/export?group=messages'))).items
      .filter((m:{placeName?:string})=>m.placeName===meeting.placeName);
    expect(await exportedMeetings(owner)).toEqual([{text:'',createdAt:expect.any(Number),id:meetingReceipt.id,placeName:meeting.placeName}]);
    expect(await exportedMeetings(outsider)).toEqual([]);
    await checked(await call(owner, `${group}/members/${outsiderHandle}`, { enabled: false }, 'PUT'));
    expect((await call(outsider, group + '/messages')).status).toBe(404);
    expect((await call(outsider, group + '/messages', meeting)).status).toBe(404);
    expect((await heart(outsider,true)).status).toBe(404);
    expect(await mentions(outsider)).toMatchObject([{href:null}]);
    expect((await call(outsider,'/v1/community',{...scoped,operationId:key()})).status).toBe(404);
    for (const target of [board, detail, detail + '/comments']) expect((await call(outsider, target)).status).toBe(404);
    expect((await call(outsider, detail + '/comments', { operationId: key(), body: 'Sau thu hồi', placeIds: [] })).status).toBe(404);
    const notice = (await checked(await call(reader, '/v1/notifications?mode=all'))).items.find((row: { id: string }) => row.id === invitation.id);
    expect(notice).toMatchObject({ label: 'Nội dung này hiện không khả dụng.', href: null });
    expect((await call(reader, link)).status).toBe(404);

    expect((await call(reader, `/v1/invites/${legacy.id}/accept`, {})).status).toBe(404);
    expect((await call(reader, `/v1/trips/${tripId}`)).status).toBe(404);
    const audit = store.collection(`beta2Trips/${tripId}/audit`);
    expect((await audit.where('action', '==', 'revoked').get()).size).toBe(1);
    await expect(getDocFromServer(doc(reader.store, (await audit.limit(1).get()).docs[0].ref.path))).rejects.toMatchObject({ code: 'permission-denied' });
    const storyId = 'emulated-story-' + key();
    const storyRef = store.doc(`beta2Stories/${storyId}`);
    await storyRef.set({ uid: owner.uid, caption: 'Story kiểm thử', photoId: 'unused-photo', expiresAt: Date.now() + 60_000 });
    expect((await call(reader, '/v1/stories')).status).toBe(404);
    const enabled = createAuthority({ storiesEnabled: true });
    const storyReply = { text: 'Chào bạn', operationId: key(), messageId: key() };
    const reply = () => enabled.request(`/v1/stories/${storyId}/reply`, {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${reader.token}` }, body: JSON.stringify(storyReply),
    });
    expect(await checked(await reply())).toEqual({ id: threadId });
    await storyRef.update({ expiresAt: Date.now() - 1 });
    expect((await reply()).status).toBe(404);
    await checked(await call(reader, `/v1/profiles/${ownerHandle}/block`, { enabled: true }, 'PUT'));
    expect((await call(owner, thread + '/messages')).status).toBe(404);
    expect((await call(owner, thread + '/messages?restore=4')).status).toBe(404);
    expect((await call(reader, thread + '/messages')).status).toBe(404);
    const blockedList = async () => (await checked(await call(reader,'/v1/account/export?group=blocks'))).items;
    const blockEntry = (await blockedList()).find((entry:{id:string})=>entry.id===owner.uid);
    expect(blockEntry.handle).toBe(ownerHandle);
    const unblock = {id:owner.uid,since:blockEntry.since};
    await checked(await call(outsider,'/v1/account/unblock',unblock));
    expect((await call(reader,'/v1/account/unblock',{...unblock,since:0})).status).toBe(409);
    expect(await blockedList()).toContainEqual(blockEntry);
    await checked(await call(reader,'/v1/account/unblock',unblock));
    expect(await blockedList()).not.toContainEqual(blockEntry);
    await store.doc(`beta2Trips/${tripId}/grants/${outsider.uid}`).set({ role: 'EDITOR', state: 'ACTIVE', expiresAt: null });
    const transfer = { uid: outsider.uid, baseRevision: 1, operationId: key() };
    expect((await checked(await call(owner, `/v1/trips/${tripId}/transfer`, transfer))).revision).toBe(2);
    expect((await checked(await call(outsider, `/v1/trips/${tripId}`))).role).toBe('OWNER');
    expect((await checked(await call(owner, `/v1/trips/${tripId}`))).role).toBe('EDITOR');
  }, 45_000);

  it('reports deletion progress using the opaque receipt after the test account is removed', async () => {
    const admin = getFirebaseAdmin();
    const subject = await actor('erase');
    const email = (await admin.auth.getUser(subject.uid)).email!;
    let code = '';
    const authority = createAuthority({ otp: createAuthOtpHandler({
      ...admin, emulatorMode: true,
      sendMail: async (message: { code: string }) => { code = message.code; },
    }) });
    const post = (path: string, body: object) => authority.request(path, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    });
    expect((await post('/v1/auth/otp/request-data-deletion', { email })).status).toBe(200);
    const requested = await post('/v1/auth/otp/confirm-data-deletion', { email, code });
    expect(requested.status).toBe(200);
    const { receiptId } = await requested.json();
    const check = async (status: string) => {
      const result = await post('/v1/account/deletion-status', { receiptId });
      expect(result.status).toBe(200);
      expect(await result.json()).toEqual({ status });
    };
    await check('requested');
    const download = (group: string) => authority.request('/v1/account/export?group=' + group, {
      headers: { authorization: 'Bearer ' + subject.token },
    });
    expect((await download('profile')).status).toBe(200);
    const cli = fileURLToPath(new URL('../privacy-operator.ts', import.meta.url));
    const run = (action: string, ...args: string[]) => promisify(execFile)(process.execPath, ['--experimental-strip-types', cli, action, subject.uid, ...args]);
    await run('begin');
    await check('processing');
    for (const group of ['profile', 'messages', 'privateTrips']) {
      expect((await download(group)).status).toBe(403);
    }
    await expect(run('complete', 'local-erasure-proof')).rejects.toHaveProperty('code', 1);
    await admin.auth.deleteUser(subject.uid);
    await admin.db.doc(`members/${subject.uid}`).delete();
    await run('complete', 'local-erasure-proof');
    await check('completed');
  }, 30_000);

  it('release ledger requires two parties and keeps a departing member scoped to their own case',async()=>{
    vi.stubEnv('TRIPMATE_TWO_PARTY_FINANCE','on');
    try{
    const [lead,member,newcomer]=await Promise.all([actor('p0-owner'),actor('p0-member'),actor('p0-editor')]);
    const db = getFirebaseAdmin().db;
    const operation = () => randomUUID().replaceAll('-', '').slice(0, 20);
    async function call(client: Client, url: string, body?: object, status = 200) {
      const response = await app.request(url, {
        method: url.endsWith('/permissions')?'PUT':body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + client.token, 'content-type': 'application/json' },
        body: body && JSON.stringify({ operationId: operation(), ...body }),
      });
      expect(response.status, await response.clone().text()).toBe(status);
      return response.json();
    }
    const create = { title: 'Private title', destination: 'Hà Nội', timezone: 'Asia/Ho_Chi_Minh',
      startDate: null, endDate: null, savedPlaceIds: [] };
    const { id } = await call(lead, '/v1/trips', create);
    const trip = db.doc('beta2Trips/' + id);
    const ledger = '/v1/trips/' + id + '/expenses';
    const overview = ledger + '/overview';
    const grant = trip.collection('grants').doc(member.uid);
    const join = async (person: Client, role: string) => {
      await trip.collection('grants').doc(person.uid).set({ state: 'ACTIVE', role });
      await db.doc('beta2Accounts/' + person.uid + '/trips/' + id).set({ id });
    };
    await join(member, 'COMPANION');
    const finance='/v1/trips/'+id+'/finance/';
    const reconcile=finance+'reconcile',permission=finance+'permissions',mine=finance+'mine';
    const due={from:member.uid,to:lead.uid,currency:'VND',minorAmount:2110000};
    const balances={VND:{[lead.uid]:2110000,[member.uid]:-2110000}};
    const current=trip.collection('financial').doc('current');
    await current.set({balances,actual:{VND:4220000}});
    await join(newcomer,'EDITOR');
    const can=async (uid:string)=>(await call(lead,overview)).finance.permissions.find((p:{uid:string})=>p.uid===uid);
    for(const person of [member,newcomer]){
      const uid=person.uid;
      expect((await can(uid)).manage).toBe(false);
      const grant={uid,expected:(await can(uid)).expected,manage:true};
      await call(newcomer,permission,grant,403);
      await call(lead,permission,grant);
      expect((await can(uid)).manage).toBe(true);
      await call(lead,permission,{uid,expected:(await can(uid)).expected,manage:false});
      expect((await can(uid)).manage).toBe(false);
    }
    for(const actor of [member,lead,newcomer])await call(actor,'/v1/trips/'+id+'/settlements',due,409);
    const offer=async()=>({...due,version:(await call(member,overview)).split[0].proposalVersion,operationId:operation(),action:'propose'});
    const respond=async(action:string)=>{
      const {id,version}=(await call(lead,overview)).finance.pending[0];
      return {action,id,version,operationId:operation()};
    };
    const sent=await offer();
    await call(lead,reconcile,sent,403);
    await call(member,reconcile,sent); await call(member,reconcile,sent);
    const confirm=await respond('confirm');
    await call(member,reconcile,confirm,403);
    await call(newcomer,reconcile,confirm,403);
    await call(lead,reconcile,await respond('dispute'));
    await call(lead,reconcile,confirm,409);
    expect((await current.get()).get('balances')).toEqual(balances);
    await call(member,reconcile,await respond('cancel'));
    expect((await current.get()).get('balances')).toEqual(balances);
    await call(member,reconcile,await offer());
    const accepted=await respond('confirm');
    await call(lead,reconcile,accepted);
    await call(lead,reconcile,accepted);
    expect((await call(member,overview)).split).toEqual([]);
    expect((await trip.collection('settlements').get()).size).toBe(1);
    expect((await current.get()).get('actual')).toEqual({VND:4220000});
    await current.update({balances});
    await call(member,'/v1/trips/'+id+'/leave',{grantVersion:grantSnapshot((await grant.get()).updateTime)});
    await call(member,overview,undefined,404);
    const own=await call(member,mine);
    expect(own.items).toMatchObject([{direction:'pay',minorAmount:2110000,state:'ready'}]);
    for(const secret of [create.title,lead.uid,newcomer.uid])expect(JSON.stringify(own)).not.toContain(secret);
    await call(member,mine,{token:own.items[0].token,action:'propose'});
    const other=(await call(lead,mine)).items[0];
    expect(other.direction).toBe('receive');
    const block=db.doc('beta2Accounts/'+lead.uid+'/blocks/'+member.uid);
    await block.set({blocked:true});
    await call(member,mine,undefined,404);
    await block.delete();
    await call(lead,mine,{action:'confirm',token:other.token});
    expect((await call(lead,overview)).split).toEqual([]);
    await join(member,'VIEWER');
    await call(member,mine,undefined,404);
    await call(member,overview,undefined,404);
    }finally{vi.unstubAllEnvs()}
  },60000);

  it('keeps active shares, historical debts and private exports separate across membership changes', async () => {
    const [lead, member, newcomer] = await Promise.all([actor('ledger-owner'), actor('ledger-member'), actor('ledger-new')]);
    const db = getFirebaseAdmin().db;
    const operation = () => randomUUID().replaceAll('-', '').slice(0, 20);
    async function call(client: Client, url: string, body?: object, status = 200) {
      const response = await app.request(url, {
        method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + client.token, 'content-type': 'application/json' },
        body: body && JSON.stringify({ operationId: operation(), ...body }),
      });
      expect(response.status, await response.clone().text()).toBe(status);
      return response.json();
    }
    const create = { title: 'Private title', destination: 'Hà Nội', timezone: 'Asia/Ho_Chi_Minh',
      startDate: null, endDate: null, savedPlaceIds: [] };
    const { id } = await call(lead, '/v1/trips', create);
    const trip = db.doc('beta2Trips/' + id);
    const ledger = '/v1/trips/' + id + '/expenses';
    const overview = ledger + '/overview';
    const grant = trip.collection('grants').doc(member.uid);
    const join = async (person: Client, role: string) => {
      await trip.collection('grants').doc(person.uid).set({ state: 'ACTIVE', role });
      await db.doc('beta2Accounts/' + person.uid + '/trips/' + id).set({ id });
    };
    await join(member, 'COMPANION');
    const grants = trip.collection('grants');
    const seed = db.batch();
    for (let i = 0; i < 19; i++) seed.set(grants.doc('!old' + i), { state: 'REVOKED', role: 'EDITOR' });
    seed.set(grants.doc('expired'), { state: 'ACTIVE', role: 'COMPANION', expiresAt: new Date(0) });
    await seed.commit();
    for (let history = 19; history <= 21; history++) {
      if (history > 19) await grants.doc('!old' + history).set({ state: 'REVOKED', role: 'COMPANION' });
      expect((await call(lead, overview)).members).toMatchObject([{ uid: lead.uid }, { uid: member.uid }]);
    }
    const meal = { originalAmount: 200000, currency: 'VND', category: 'Ăn uống', visibility: 'shared', note: '', splitWith: [] };
    await call(lead, ledger, { ...meal, baseRevision: 1 });
    const due = { from: member.uid, to: lead.uid, currency: 'VND', minorAmount: 100000 };
    expect((await call(member, overview)).split).toEqual([due]);
    await call(member, ledger, { ...meal, baseRevision: 2, originalAmount: 49000, visibility: 'private' });
    const cards = '/v1/trips?totals=shared';
    const summary = { budget: null, sharedActual: { VND: 200000 } };
    expect((await call(member, cards)).items[0].finances).toEqual(summary);
    expect((await call(member, '/v1/trips')).items[0]).not.toHaveProperty('finances');
    await call(member, '/v1/trips/' + id + '/apply', { baseRevision: 3, action: 'reminder', change: { kind: 'add', text: 'My own reminder' } });
    await grant.update({ role: 'VIEWER' });
    expect((await call(member, cards)).items[0]).not.toHaveProperty('finances');
    await call(member, overview, undefined, 404);
    expect((await call(lead, overview)).split).toEqual([due]);
    await grant.update({ state: 'REVOKED' });
    const after = await call(lead, overview);
    expect(after.split).toEqual([due]);
    expect(after.former).toEqual([{ uid: member.uid, code: expect.any(String) }]);
    expect((await call(member, cards)).items).toEqual([{ id, available: false }]);
    const download = '/v1/account/export?group=privateTrips';
    const exported = await call(member, download);
    expect(exported.items).toMatchObject([{ id, private: { reminders: [{ text: 'My own reminder' }] } }]);
    expect(JSON.stringify(exported)).not.toContain(create.title);
    expect((await call(lead, download)).items).toEqual([]);
    await join(newcomer, 'COMPANION');
    expect((await call(newcomer, download)).items).toEqual([]);
    expect((await call(newcomer, overview)).split).toEqual([]);
    expect((await call(lead, overview)).split).toEqual([due]);
    await join(member, 'EDITOR');
    expect(await call(lead, overview)).not.toHaveProperty('former');
    await call(member, '/v1/trips/' + id + '/settlements', due);
    await call(lead, '/v1/trips/' + id + '/settlements', due, 409);
    expect((await call(lead, overview)).split).toEqual([]);
  }, 60_000);

  it('rejects skipped times on insertion, bulk reordering, and zone changes without applying the rest of the edit',async()=>{
    const headers={'content-type':'application/json',authorization:'Bearer '+owner.token};
    const send=async(url:string,body:object,status=200)=>{
      const r=await app.request(url,{method:'POST',headers,body:JSON.stringify({
        operationId:randomUUID().replaceAll('-','').slice(0,20),...body,
      })});
      expect(r.status).toBe(status);
      if(status===422)expect(await r.clone().json()).toMatchObject({code:'clock-gap'});
      return r.json();
    };
    const date='2026-03-08',zone='America/New_York';
    const calendar={startDate:date,endDate:date,timezone:'Asia/Ho_Chi_Minh'};
    const created=await send('/v1/trips',{...calendar,title:'Local',destination:'New York',savedPlaceIds:[]});
    const path='/v1/trips/'+created.id;
    const read=async()=> (await app.request(path,{headers})).json();
    const save=(stopId:string,time:string,baseRevision:number,status=200)=>send(path+'/apply',{
      action:'save-stop',stopId,privateNote:'',baseRevision,
      fields:{title:stopId,time,date,dayIndex:null,placeId:null,sharedNote:''},
    },status);
    await save('day','02:30',1);
    const move={action:'dates',...calendar,timezone:zone,baseRevision:2};
    const before=await read();
    await send(path+'/apply',move,422);
    expect(await read()).toEqual(before);
    await save('day','00:30',2);
    await send(path+'/apply',{...move,baseRevision:3});
    await save('other','02:30',4,422);
    await save('other','03:00',4);
    const current=await read();
    await send(path+'/apply',{action:'reorder-day',baseRevision:5,stopIds:['day','other'],times:['00:30','02:00']},422);
    expect(await read()).toEqual(current);
    await send(path+'/apply',{...move,baseRevision:5,startDate:'2026-11-01',endDate:'2026-11-01'});
    await send(path+'/apply',{action:'save-stop',baseRevision:6,stopId:'fall',privateNote:'',
      fields:{title:'Repeat',time:'01:30',date:'2026-11-01',dayIndex:null,placeId:null,sharedNote:''}});
    expect((await read()).activities[2]).toMatchObject({time:'01:30',date:'2026-11-01'});
  });

  it('supports inclusive day 366, flexible ends, and consistent summaries after rescheduling', async () => {
    const person = await actor('calendar');
    const post = async (url: string, body: object, status = 200) => {
      const response = await app.request(url, {
        method: 'POST', headers: { authorization: 'Bearer ' + person.token, 'content-type': 'application/json' },
        body: JSON.stringify({ operationId: randomUUID().replaceAll('-', '').slice(0, 20), ...body }),
      });
      expect(response.status, await response.clone().text()).toBe(status);
      return response.json();
    };
    const get = async (path: string) => (await app.request(path, {headers:{authorization:'Bearer '+person.token}})).json();
    const payload = { title: 'Calendar', destination: 'Huế', timezone: 'Asia/Ho_Chi_Minh',
      startDate: '2028-01-01', endDate: '2028-12-31', savedPlaceIds: [] };
    await post('/v1/trips', { ...payload, endDate: '2029-01-01' }, 422);
    const { id } = await post('/v1/trips', payload);
    const path = '/v1/trips/' + id;
    await post(path + '/apply', { action: 'save-stop', baseRevision: 1, stopId: 'final', privateNote: '',
      fields: { title: 'Dinner', date: payload.endDate, dayIndex: null, time: '19:00', placeId: null, sharedNote: '' } });
    await post(path + '/apply', { action: 'dates', baseRevision: 2, startDate: '2028-01-02', endDate: null });
    const plan = await get(path);
    expect(plan.trip).toMatchObject({ startDate: '2028-01-02', endDate: '2029-01-01', automaticEnd: true });
    expect(plan.activities[0].date).toBe(plan.trip.endDate);
    expect((await get('/v1/trips')).items[0].trip).toEqual(plan.trip);
    await post(path + '/apply', { action: 'dates', baseRevision: 3, startDate: '2028-01-02', endDate: '2029-01-02' }, 422);
    await post(path + '/apply', { action: 'dates', baseRevision: 3, startDate: null, endDate: null });
    expect((await get(path)).activities[0]).toMatchObject({ date: null, dayIndex: 366 });
    const shrink={action:'dates',baseRevision:4,startDate:'2028-03-01',endDate:'2028-03-03'};
    await post(path+'/apply',shrink,422);
    expect((await get(path)).trip.revision).toBe(4);
    await post(path+'/apply',{...shrink,overflow:'last-day',timezone:'Asia/Tokyo'});
    expect((await get(path)).activities[0]).toMatchObject({date:'2028-03-03',time:'19:00',previousSlot:{dayIndex:366,revision:5}});
    expect((await get(path)).trip.timezone).toBe('Asia/Tokyo');
    await post(path+'/apply',{...shrink,overflow:'ideas'},409);
    await post(path+'/apply',{...shrink,baseRevision:5,endDate:'2028-03-02',overflow:'ideas'});
    expect((await get(path)).activities[0]).toMatchObject({title:'Dinner',date:null,dayIndex:null,time:null,
      previousSlot:{date:'2028-03-03',time:'19:00',revision:6}});
  }, 30_000);
  it('checks the owner, current board, audience and caption version on every edit',async()=>{
    const {db}=getFirebaseAdmin(),ref=db.collection('beta2Posts').doc();
    const group=db.collection('beta2Threads').doc();
    const key=()=>randomUUID().replaceAll('-','').slice(0,20);
    const edit=async(actor:Client,body:object,expected:number)=>{
      const result=await app.request('/v1/posts/'+ref.id,{
        method:'PATCH',body:JSON.stringify(body),headers:{authorization:'Bearer '+actor.token,'content-type':'application/json'},
      });
      expect(result.status,await result.clone().text()).toBe(expected);
    };
    const first={operationId:key(),body:'Sáng mùa thu',baseRevision:0,visibility:'private'};
    const original={uid:owner.uid,body:'Mùa thu',visibility:'private',kind:'status',withdrawn:false,mediaIds:[],placeIds:[]};
    await ref.create(original);
    await edit(reader,first,404);
    await edit(owner,{...first,body:' '},422);
    await edit(owner,{...first,placeIds:['hoi-an']},422);
    await edit(owner,{...first,visibility:'public'},422);
    vi.stubEnv('TRIPMATE_POST_EDITS','off');
    try{await edit(owner,first,409);}finally{vi.unstubAllEnvs()}
    await Promise.all([edit(owner,first,200),edit(owner,first,200)]);
    await edit(owner,{...first,body:'Chiều mùa thu'},409);
    await edit(owner,{...first,operationId:key()},409);
    expect((await ref.get()).get('revision')).toBe(1);
    const wider={...first,operationId:key(),baseRevision:1,visibility:'public',confirmWiderAudience:true};
    await edit(owner,wider,200);
    await edit(owner,first,200);
    expect((await ref.get()).data()).toMatchObject({revision:2,visibility:'public'});
    await group.create({tripId:'trip',people:[reader.uid]});
    await ref.set({...original,groupId:group.id});
    const change={...first,operationId:key()};
    await edit(owner,change,404);
    await group.update({people:[reader.uid,owner.uid]});
    await edit(owner,{...wider,baseRevision:0,operationId:key()},403);
    await edit(owner,change,200);
    await group.update({people:[reader.uid]});
    await edit(owner,change,404);
    const credit='\n\n📷 Demo · CC BY 4.0';
    await ref.set({...original,albumKey:'private-album',kind:'photo',mediaIds:['test-photo'],body:original.body+credit});
    await edit(owner,{...wider,baseRevision:0,operationId:key()},409);
    await edit(owner,{...first,operationId:key(),body:'a'.repeat(4000)},422);
    await edit(owner,{...first,operationId:key()},200);
    expect((await ref.get()).data()).toMatchObject({body:first.body+credit,revision:1,mediaIds:['test-photo']});
    await ref.update({withdrawn:true});
    await edit(owner,{...first,operationId:key(),baseRevision:1},404);
  },30_000);
});
