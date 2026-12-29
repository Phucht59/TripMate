import {OpenAPIHono} from '@hono/zod-openapi';
import type {DocumentData,Firestore,Transaction} from 'firebase-admin/firestore';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {registerDayPreferences} from '../src/day-preferences.ts';
import {ApiError,type ApiEnv,type ApiScope} from '../src/http.ts';

const root='beta2Trips/dalat',first='2027-01-02',second='2027-01-03',third='2027-01-04';
const trip={ownerUid:'mai',state:'OPEN',revision:7,startDate:first,endDate:third,timezone:'Asia/Ho_Chi_Minh'};
const plan={revision:7,activities:[{date:first}]};
const grant=root+'/grants/linh';
function fixture(){
  const rows=new Map<string,DocumentData>([
    [root,trip],[root+'/plans/current',plan],[grant,{role:'EDITOR',state:'ACTIVE',epoch:1}],
  ]);
  const doc=(path:string)=>({path,collection:(name:string)=>collection(path+'/'+name)});
  const collection=(path:string)=>({doc:(id:string)=>doc(path+'/'+id)});
  const get=({path}:{path:string})=>({exists:rows.has(path),data:()=>rows.get(path),
    updateTime:{seconds:rows.get(path)?.epoch??1,nanoseconds:0}});
  const tx={get,getAll:(...refs:{path:string}[])=>refs.map(get),
    set:({path}:{path:string},data:DocumentData)=>rows.set(path,data)} as unknown as Transaction;
  const store={doc,collection,runTransaction:(run:(tx:Transaction)=>unknown)=>run(tx)} as unknown as Firestore;
  const app=new OpenAPIHono<ApiEnv>();
  const member:ApiScope['member']=async(c,next)=>{
    c.set('actor',{uid:c.req.header('user')!} as ApiEnv['Variables']['actor']);
    await next();
  };
  app.onError((error,c)=>{
    if(error instanceof ApiError)return c.json({code:error.code},error.status);
    throw error;
  });
  registerDayPreferences({app,db:()=>store,member,verified:member,activeIdentity:member,browse:member});
  const request=async(user='mai',body?:object)=>{
    const response=await app.request('/v1/trips/dalat/day-preferences',{
      headers:{user,'Content-Type':'application/json'},method:body?'POST':'GET',body:JSON.stringify(body),
    });
    return {status:response.status,...await response.json() as {version?:string}};
  };
  const edit=(expected:unknown,change:object,baseRevision=7)=>({
    operationId:'a'.repeat(20),baseRevision,expected,change,
  });
  return {request,edit,rows};
}

beforeEach(()=>{
  vi.stubEnv('GCLOUD_PROJECT','demo-tripmate-foundation');
  vi.stubEnv('FIRESTORE_EMULATOR_HOST','127.0.0.1:9991');
  vi.stubEnv('FIREBASE_AUTH_EMULATOR_HOST','127.0.0.1:9992');
  vi.stubEnv('VITE_TRIPMATE_COMPANION','on');
  vi.stubEnv('VERCEL',undefined);
  vi.stubEnv('TRIPMATE_ENV',undefined);
});
afterEach(()=>{
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const prepare={kind:'prepare',enabled:true};
const stop={kind:'prepare',enabled:false};
const beforeTrip=()=>vi.spyOn(Date,'now').mockReturnValue(Date.parse('2027-01-01T12:00:00Z'));

it('preparation is opt-in per grant, idempotent and independent of rest, muting and shared revision',async()=>{
  beforeTrip();
  const {request,edit,rows}=fixture();
  const initial=await request('linh');
  expect(initial).toMatchObject({prepareThrough:null,askOnly:false});
  const muted=await request('linh',edit(initial.version,{kind:'muted',enabled:true,day:second}));
  const body=edit(muted.version,prepare);
  const enabled=await request('linh',body);
  expect(enabled).toMatchObject({status:200,prepareThrough:third,muted:[second]});
  expect(await request('linh',body)).toEqual(enabled);
  expect(await request()).toMatchObject({prepareThrough:null});
  expect((await request('mai',edit(enabled.version,stop))).status).toBe(409);
  rows.set(root,{...trip,revision:8});
  expect(await request('linh')).toEqual(enabled);
  expect((await request('linh',edit(enabled.version,stop))).status).toBe(409);
  expect(await request('linh',edit(enabled.version,stop,8))).toMatchObject({
    status:200,askOnly:false,prepareThrough:null,muted:[second],
  });
  expect((await request('linh',body)).status).toBe(409);
  expect(rows.get(root)).toEqual({...trip,revision:8});
  expect(rows.get(root+'/plans/current')).toEqual(plan);
});

it('ask-only and reset revoke preparation and returning to ordinary suggestions never opts back in',async()=>{
  beforeTrip();
  const {request,edit}=fixture();
  const enabled=await request('mai',edit((await request()).version,prepare));
  const quiet=await request('mai',edit(enabled.version,{kind:'askOnly',enabled:true}));
  expect(quiet).toMatchObject({askOnly:true,prepareThrough:null});
  expect(await request('mai',edit(quiet.version,prepare))).toMatchObject({status:409,code:'conflict'});
  const normal=await request('mai',edit(quiet.version,{kind:'askOnly',enabled:false}));
  expect(normal).toMatchObject({askOnly:false,prepareThrough:null});
  const again=await request('mai',edit(normal.version,prepare));
  expect(await request('mai',edit(again.version,{kind:'reset'}))).toMatchObject({
    status:200,askOnly:false,prepareThrough:null,rest:[],muted:[],
  });
});

it.each([
  ['Asia/Ho_Chi_Minh','2027-01-04T17:00:00Z'],
  ['America/Los_Angeles','2027-01-05T08:00:00Z'],
])('expires at midnight after the last local day in %s',async(timezone,midnight)=>{
  const clock=beforeTrip();
  const {request,edit,rows}=fixture();
  rows.set(root,{...trip,timezone});
  const body=edit((await request()).version,prepare);
  clock.mockReturnValue(Date.parse(midnight)-1);
  const enabled=await request('mai',body);
  expect(enabled).toMatchObject({status:200,prepareThrough:third});
  clock.mockReturnValue(Date.parse(midnight));
  const disabled=await request();
  expect(disabled).toMatchObject({status:200,prepareThrough:null});
  expect(disabled.version).not.toBe(enabled.version);
  expect(rows.get('beta2Accounts/mai/dayPreferences/dalat')?.prepareThrough).toBeNull();
  expect(await request()).toEqual(disabled);
  expect((await request('mai',body)).status).toBe(409);
  expect(await request('mai',edit(disabled.version,prepare))).toMatchObject({status:422,code:'prepare-unavailable'});
  expect(await request('mai',edit(disabled.version,stop))).toMatchObject({status:200,prepareThrough:null});
});

it('revokes preparation even if dates were restored before the next visit',async()=>{
  beforeTrip();
  const {request,edit,rows}=fixture();
  const initial=await request();
  const enabled=await request('mai',edit(initial.version,prepare));
  expect(enabled).toMatchObject({prepareThrough:third});
  rows.set(root,{...trip,revision:9,prepareEpoch:9});
  const cleared=await request();
  expect(cleared).toMatchObject({prepareThrough:null});
  expect((await request('mai',edit(enabled.version,prepare,9))).status).toBe(409);
  await request('mai',edit(cleared.version,prepare,9));
  rows.set(root,{...trip,revision:10,prepareEpoch:9});
  expect(await request()).toMatchObject({prepareThrough:third});
});

it.each([second,'2027-01-06',null])('changing the fixed end to %s cannot extend or revive a previous consent',async endDate=>{
  beforeTrip();
  const {request,edit,rows}=fixture();
  const body=edit((await request()).version,prepare);
  await request('mai',body);
  rows.set(root,{...trip,revision:8,endDate});
  expect((await request('mai',body)).status).toBe(409);
  expect(rows.get('beta2Accounts/mai/dayPreferences/dalat')?.prepareThrough).toBeNull();
  rows.set(root,{...trip,revision:9});
  const cleared=await request();
  expect(cleared).toMatchObject({prepareThrough:null});
  expect(await request('mai',edit(cleared.version,prepare,9))).toMatchObject({status:200,prepareThrough:third});
});

it.each([
  {endDate:null,scheduleWindow:{revision:7,throughDay:third}},
  {automaticEnd:true},{startDate:null},{endDate:'2027-01-01'},{timezone:'Missing/Zone'},{timezone:undefined},
])('declines inferred, missing or invalid windows %j',async invalid=>{
  beforeTrip();
  const {request,edit,rows}=fixture();
  rows.set(root,{...trip,...invalid});
  const {version}=await request();
  expect(await request('mai',edit(version,prepare))).toMatchObject({status:422,code:'prepare-unavailable'});
  expect(await request('mai',edit(version,stop))).toMatchObject({status:200,prepareThrough:null});
});

it('never accepts a client expiration or restores consent on a new grant',async()=>{
  beforeTrip();
  const {request,edit,rows}=fixture();
  const {version}=await request('linh');
  expect((await request('linh',edit(version,{...prepare,prepareThrough:'2032-01-01'}))).status).toBe(400);
  const enabled=await request('linh',edit(version,prepare));
  expect(enabled).toMatchObject({status:200,prepareThrough:third});
  rows.set(grant,{role:'EDITOR',state:'ACTIVE',epoch:2});
  expect(await request('linh')).toMatchObject({prepareThrough:null});
  expect((await request('linh',edit(enabled.version,prepare))).status).toBe(409);
});

it('A25 marks an explicit empty day without touching the group plan or another editor',async()=>{
  const {request,edit,rows}=fixture();
  const initial=await request();
  expect(initial).toMatchObject({status:200,rest:[],muted:[],askOnly:false});
  const body=edit(initial.version,{kind:'rest',day:second,enabled:true});
  const updated=await request('mai',body);
  expect(updated).toMatchObject({status:200,rest:[second]});
  expect(await request('mai',body)).toEqual(updated);
  expect(await request()).toEqual(updated);
  expect(await request('linh')).toMatchObject({rest:[]});
  expect(rows.get(root)).toEqual(trip);
  expect(rows.get(root+'/plans/current')).toEqual(plan);
  const clear=edit(updated.version,{kind:'rest',day:second,enabled:false});
  expect(await request('mai',clear)).toMatchObject({status:200,rest:[]});
  expect((await request('mai',body)).status).toBe(409);
});

it('A25 rejects an occupied day, a date outside the trip, or a concurrent plan change',async()=>{
  const {request,edit}=fixture();
  const {version}=await request();
  const mark=(day:string,revision=7)=>request('mai',edit(version,{kind:'rest',day,enabled:true},revision));
  expect((await mark(first)).status).toBe(409);
  expect((await mark('2027-01-05')).status).toBe(422);
  expect((await mark('Ngày 1')).status).toBe(422);
  expect((await mark(second,6)).status).toBe(409);
  expect(await request()).toMatchObject({rest:[]});
});

it('C03 and C10 retain a dismissal across note edits, independent of rest and trip mode',async()=>{
  const {request,edit,rows}=fixture();
  const {version}=await request();
  const muted=await request('mai',edit(version,{kind:'muted',day:second,enabled:true}));
  rows.set(root,{...trip,revision:8});
  rows.set(root+'/plans/current',{revision:8,activities:[{date:first,sharedNote:'nước'}]});
  expect(await request()).toMatchObject({muted:[second],rest:[]});
  const mode=await request('mai',edit(muted.version,{kind:'askOnly',enabled:true},8));
  expect(mode).toMatchObject({askOnly:true,muted:[second]});
  const rest=await request('mai',edit(mode.version,{kind:'rest',day:third,enabled:true},8));
  expect(rest).toMatchObject({rest:[third],askOnly:true,muted:[second]});
  expect(await request('linh')).toMatchObject({rest:[],muted:[],askOnly:false});
  expect(await request('mai',edit(rest.version,{kind:'reset'},8))).toMatchObject({rest:[],muted:[],askOnly:false});
});

it('never restores personal choices across a new grant, a block, or loss of role',async()=>{
  const {request,edit,rows}=fixture();
  const {version}=await request('linh');
  const body=edit(version,{kind:'rest',day:second,enabled:true});
  expect(await request('linh',body)).toMatchObject({rest:[second]});
  rows.set(grant,{role:'VIEWER',state:'ACTIVE',epoch:2});
  expect((await request('linh')).status).toBe(404);
  expect((await request('linh',body)).status).toBe(404);
  rows.set(grant,{role:'EDITOR',state:'ACTIVE',epoch:3});
  expect(await request('linh')).toMatchObject({rest:[]});
  expect((await request('linh',body)).status).toBe(409);
  rows.set('beta2Accounts/mai/blocks/linh',{});
  expect((await request('linh')).status).toBe(404);
  expect((await request('guest')).status).toBe(404);
});

it('isolates hosted preferences from the group and rechecks access and the kill switch on every request',async()=>{
  for(const [name,value] of Object.entries({
    VERCEL:'1',VERCEL_ENV:'production',TRIPMATE_ENV:'production',TRIPMATE_COMPANION:'on',
    TRIPMATE_PLANNING:'on',TRIPMATE_FIREBASE_PROJECT:'tripmate-518b6',TRIPMATE_MEDIA_BUCKET:'tripmate-private',
    GCLOUD_PROJECT:'tripmate-518b6',GOOGLE_CLOUD_PROJECT:'tripmate-518b6',
    FIREBASE_AUTH_EMULATOR_HOST:'',FIRESTORE_EMULATOR_HOST:'',FUNCTIONS_EMULATOR:'',
    VITE_TRIPMATE_COMPANION:'off',
  }))vi.stubEnv(name,value);
  const {request,edit,rows}=fixture();
  const initial=await request('linh');
  const body=edit(initial.version,{kind:'rest',day:second,enabled:true});
  expect(await request('linh',body)).toMatchObject({status:200,rest:[second]});
  expect(await request('mai')).toMatchObject({status:200,rest:[]});
  expect((await request('guest',body)).status).toBe(404);
  rows.delete(grant);
  expect((await request('linh',body)).status).toBe(404);
  vi.stubEnv('TRIPMATE_COMPANION','off');
  expect((await request('mai')).status).toBe(404);
  expect((await request('mai',body)).status).toBe(404);
  expect(rows.get(root+'/plans/current')).toEqual(plan);
});

it('rejects disabled previews and unrelated projects',async()=>{
  const {request}=fixture();
  vi.stubEnv('VITE_TRIPMATE_COMPANION','off');
  expect((await request()).status).toBe(404);
  vi.stubEnv('VITE_TRIPMATE_COMPANION','on');
  vi.stubEnv('GCLOUD_PROJECT','other');
  expect((await request()).status).toBe(404);
});
