import type { DocumentData, Firestore, Transaction } from 'firebase-admin/firestore';
import { afterEach, expect, it, vi } from 'vitest';
import { notifySchedule, scheduledSummary, scheduleWindow, tripCardSummary } from '../src/trip-access.ts';
import { applyMutation } from '../src/trips.ts';

const trip = {
  id:'lake', ownerUid:'mai', title:'Hồ Xuân Hương', destination:'Đà Lạt', timezone:'Asia/Ho_Chi_Minh',
  startDate:'2027-04-10', endDate:null, revision:4, state:'OPEN',
};
const fields = {title:'Bên hồ', time:'08:00', date:'2027-04-13', dayIndex:null, placeId:null, sharedNote:''};
const root = 'beta2Trips/lake';
const personal = root+'/private/mai';

// Count only the references the transaction actually asks for. No credentials,
// network calls or emulator switches are needed for the hosted defaults.
function fixture() {
  const rows = new Map<string, DocumentData>([
    [root, trip],
    [root+'/plans/current', {revision:4,activities:[{id:'walk',...fields}]}],
    [personal, {ownerUid:'mai',stopNotes:{walk:'Riêng'}}],
  ]);
  const reads: string[] = [];
  let rosterReads=0;
  const writes = new Map<string, DocumentData>();
  const doc = (path:string) => ({path, collection:(name:string)=>collection(path+'/'+name)});
  const collection = (path:string) => ({
    path, doc:(id:string)=>doc(path+'/'+id), where(){return this;}, limit(){return this;},
  });
  const snapshot = (path:string) => {
    reads.push(path);
    return {ref:doc(path),id:path.split('/').at(-1),exists:rows.has(path),data:()=>rows.get(path),get:(field:string)=>rows.get(path)?.[field]};
  };
  const write = (ref:{path:string}, value:DocumentData) => writes.set(ref.path,value);
  const transaction = {
    get:async ({path}:{path:string})=>{
      if(path!==root+'/grants')return snapshot(path);
      rosterReads++;
      return {docs:[...rows.keys()].filter(key=>key.startsWith(path+'/') && rows.get(key)?.state==='ACTIVE').map(snapshot)};
    },
    getAll:async (...refs:{path:string}[])=>refs.map(ref=>snapshot(ref.path)),
    set:write, create:write,
  } as unknown as Transaction;
  const store = {doc, collection, runTransaction:(run:(tx:Transaction)=>unknown)=>run(transaction)} as unknown as Firestore;
  return {store,transaction,rows,reads,writes,rosterReads:()=>rosterReads};
}

afterEach(()=>vi.unstubAllEnvs());

it('skips the calendar roster on same-day edits and reuses it for notifications when moving the last stop', async()=>{
  vi.stubEnv('TRIPMATE_TODAY_INDEX','on');
  const edit=async(change:Partial<typeof fields>)=>{
    const db=fixture();
    for(const [id,role] of [['linh','EDITOR'],['anh','COMPANION'],['an','VIEWER']]){
      db.rows.set(root+'/grants/'+id,{role,state:'ACTIVE'});
    }
    db.rows.set(root+'/grants/phuc',{role:'EDITOR',state:'REVOKED'});
    db.rows.set('beta2Accounts/anh/blocks/mai',{});
    await applyMutation(db.store,'mai','lake',{action:'save-stop',stopId:'walk',operationId:'h'.repeat(20),
      baseRevision:4,fields:{...fields,...change},privateNote:'Riêng'});
    return db;
  };
  const title=await edit({title:'Ăn sáng'});
  expect.soft(title.rosterReads()).toBe(0);
  const clock=await edit({time:'10:00'});
  expect.soft(clock.rosterReads()).toBe(1);
  expect([...clock.writes.keys()].filter(path=>path.includes('/trips/'))).toEqual([]);
  const later=await edit({date:'2027-04-17'});
  expect.soft(later.rosterReads()).toBe(1);
  expect(later.writes.get(root)?.scheduleWindow).toEqual({revision:5,throughDay:'2027-04-17'});
  expect(later.writes.get('beta2Accounts/linh/trips/lake')?.throughDay).toBe('2027-04-17');
  for(const id of ['an','phuc'])expect(later.writes.has('beta2Accounts/'+id+'/trips/lake')).toBe(false);
  expect([...later.writes.keys()].filter(path=>path.includes('/notifications/'))).toEqual([expect.stringMatching(/^beta2Accounts\/linh\//)]);
});

it('keeps flexible end dates consistent as stops move and falls back for invalid or stale hints', () => {
  for (const dates of [[],[null,trip.startDate],['2027-04-15',null,'2027-04-13']]) {
    const activities = dates.map(date=>({date}));
    const card = tripCardSummary({...trip,scheduleWindow:scheduleWindow(trip,activities)});
    expect(card).toEqual(scheduledSummary(trip,activities));
    expect(card).not.toHaveProperty('scheduleWindow');
  }
  for (const hint of [undefined,null,{revision:3,throughDay:'2027-04-19'},{revision:4,throughDay:'2027-02-30'},
    {revision:4,throughDay:'2027-04-09'}]) {
    expect(tripCardSummary({...trip,scheduleWindow:hint})).toBeNull();
  }
  const fixed = {...trip,endDate:'2027-04-20'};
  expect(scheduleWindow(fixed,[fields])).toBeNull();
  expect(tripCardSummary(fixed)).toMatchObject({endDate:fixed.endDate});
});

it('refreshes the directory for date and timezone edits and notifies even with indexing disabled',async()=>{
  vi.stubEnv('TRIPMATE_CALENDAR_PREVIEW','on');
  for(const enabled of [true,false]){
    vi.stubEnv('TRIPMATE_TODAY_INDEX',enabled?'on':'off');
    const {store,rows,writes,rosterReads}=fixture();
    rows.set(root+'/grants/linh',{role:'EDITOR',state:'ACTIVE'});
    await applyMutation(store,'mai','lake',{action:'dates',baseRevision:4,operationId:'s'.repeat(20),
      startDate:'2027-04-11',endDate:null,timezone:'Asia/Singapore'});
    expect(rosterReads()).toBe(1);
    expect(writes.get(root)).toMatchObject({timezone:'Asia/Singapore',scheduleWindow:{revision:5,throughDay:'2027-04-14'}});
    expect(writes.get('beta2Accounts/linh/trips/lake')?.throughDay).toBe(enabled?'2027-04-14':undefined);
    expect([...writes.keys()].some(path=>path.startsWith('beta2Accounts/linh/notifications/'))).toBe(true);
  }
});

it('skips private reads on shared writes and unchanged note writes outside the emulator', async () => {
  for (const key of ['FIRESTORE_EMULATOR_HOST','FIREBASE_AUTH_EMULATOR_HOST','TRIPMATE_SCOPED_PLAN_READS','TRIPMATE_SKIP_UNCHANGED_NOTES'])
    vi.stubEnv(key,undefined);
  const common = {baseRevision:4,stopId:'walk',operationId:'a'.repeat(20)};
  const lock = fixture();
  await applyMutation(lock.store,'mai','lake',{...common,action:'set-time-lock',locked:true});
  expect(lock.reads).not.toContain(personal);
  expect(lock.writes.get(root)).toMatchObject({revision:5,endDate:null,scheduleWindow:{revision:5,throughDay:fields.date}});
  const same = fixture();
  const save = {...common,action:'save-stop' as const,fields,privateNote:'Riêng'};
  await applyMutation(same.store,'mai','lake',save);
  expect(same.reads).toContain(personal);
  expect(same.writes.has(personal)).toBe(false);
  const clear = fixture();
  await applyMutation(clear.store,'mai','lake',{...save,privateNote:''});
  expect(clear.writes.get(personal)?.stopNotes).toEqual({});
  const stale = fixture();
  await expect(applyMutation(stale.store,'mai','lake',{...save,baseRevision:3})).rejects.toMatchObject({code:'conflict'});
  expect(stale.writes.size).toBe(0);
});

it('reuses the roster once per notification and rechecks expiry, roles and blocks', async () => {
  const {store,transaction,rows,reads,writes} = fixture();
  const grant = {state:'ACTIVE',role:'EDITOR'};
  rows.set(root+'/grants/linh',grant);
  rows.set(root+'/grants/phuc',{...grant,role:'VIEWER'});
  rows.set(root+'/grants/anh',{...grant,expiresAt:{toMillis:()=>0}});
  rows.set(root+'/grants/an',grant);
  rows.set('beta2Accounts/an/blocks/mai',{});
  await notifySchedule(store,transaction,'lake','mai','mai','walk');
  expect(reads.filter(path=>path.includes('/grants/'))).toHaveLength(4);
  expect([...writes.keys()]).toEqual([expect.stringMatching(/^beta2Accounts\/linh\/notifications\//)]);
});

it('retires the outgoing leg on removal while keeping unrelated transport in both views', async () => {
  const {store,rows,writes} = fixture();
  const remaining = {from:'cafe',mode:'pedestrian'};
  rows.set(root+'/plans/current',{revision:4,activities:[
    {id:'walk',...fields},
    {id:'cafe',...fields,time:'10:00',arrival:{from:'walk',mode:'motorcycle'}},
    {id:'bus',...fields,time:'11:00',arrival:remaining},
  ]});
  await applyMutation(store,'mai','lake',{action:'remove-stop',baseRevision:4,stopId:'walk',operationId:'d'.repeat(20)});
  for (const path of ['plans','projections']) {
    const stops = writes.get(root+'/'+path+'/current')?.activities;
    expect(stops).toHaveLength(2);
    expect(stops[0]).not.toHaveProperty('arrival');
    expect(stops[1].arrival).toEqual(remaining);
  }
});
