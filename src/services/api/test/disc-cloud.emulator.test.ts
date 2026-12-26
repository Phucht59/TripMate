import {it,expect,vi} from 'vitest';
import {randomBytes,randomUUID} from 'node:crypto';
import {OpenAPIHono} from '@hono/zod-openapi';
import type {DecodedIdToken} from 'firebase-admin/auth';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../lib/firebase-admin.mjs';
import type {ApiScope,ApiEnv} from '../src/http.ts';
import {registerDiscovery,serve} from '../src/disc/feed.ts';
import {gunzipSync} from 'node:zlib';
import {feedbackKey} from '../src/disc/exchange.ts';
import {registerFeedback,sweep} from '../src/disc/feedback.ts';
import {registerAccounts} from '../src/accounts.ts';

vi.mock('../src/disc/outbox.ts',async original=>({
  ...await original<typeof import('../src/disc/outbox.ts')>(),live:()=>true,enabled:()=>true,
}));

it.skipIf(!usesFirebaseEmulators())('online opt-in learns only from issued cards and clears derived rows on opt-out',async()=>{
  const {db}=getFirebaseAdmin(),uid=randomUUID();
  const member:ApiScope['member']=async(c,next)=>{c.set('actor',{uid} as DecodedIdToken);await next()};
  const app=new OpenAPIHono<ApiEnv>();
  const scope={app,db:()=>db,member,browse:member,activeIdentity:member,verified:member};
  registerAccounts(scope);registerFeedback(scope);registerDiscovery(scope);
  const account=db.doc('members/'+uid),pref=db.doc('beta2Accounts/'+uid+'/settings/discovery');
  const ref=db.doc('discFeedback/'+feedbackKey(uid)),expiry=db.doc('discCheckpoints/interest_'+feedbackKey(uid));
  vi.stubEnv('TRIPMATE_DISC_TICKETS',randomBytes(32).toString('hex'));
  vi.stubEnv('TRIPMATE_DISC_PARTITIONS','off');
  const post=async(path:string,body:object,method='POST')=>expect((await app.request(path,{method,
    body:JSON.stringify(body),headers:{'Content-Type':'application/json'}})).status).toBe(200);
  const preferences=(version:number,adaptive:boolean)=>post('/v1/account/discovery',{
    version,adaptive,personalized:true,prefer:[],less:[],authors:[],hidden:[],operationId:randomBytes(10).toString('hex')},'PUT');
  try{
    await account.set({enabled:true,status:'active'});
    const signals=async()=>{
      const result=await app.request('/v1/account/discovery/interests');
      expect(result.status).toBe(200);
      expect(result.headers.get('cache-control')).toContain('no-store');
      return result.json();
    };
    await preferences(0,false);
    expect(await signals()).toEqual({recent:[],saved:[]});
    const feed=()=>serve(db,uid,{session:'review'});
    const prior=await feed();
    expect(prior.items.every(c=>c.display.length===36)).toBe(true);
    // A client that refuses gzip must still receive the same authorized cards.
    const load=(encoding:string)=>app.request('/v1/discovery?session=review',{headers:{'Accept-Encoding':encoding}});
    for(const accepts of ['gzip;q=0, identity','gzip']){
      const result=await load(accepts);
      expect(result.status).toBe(200);
      expect(result.headers.get('cache-control')).toContain('no-store');
      expect(result.headers.get('vary')).toContain('Accept-Encoding');
      const compressed=accepts==='gzip';
      expect(result.headers.get('content-encoding')).toBe(compressed?'gzip':null);
      const bytes=Buffer.from(await result.arrayBuffer());
      const decoded=compressed?gunzipSync(bytes):bytes;
      if(compressed)expect(bytes.length).toBeLessThan(decoded.length);
      expect(JSON.parse(decoded.toString()).items.map((p:{id:string})=>p.id)).toEqual(prior.items.map(p=>p.id));
    }
    await preferences(1,true);
    const page=await feed();
    const entry=page.items.find(c=>c.kind==='place' && !!c.topic)!;
    expect(entry.display.length).toBeGreaterThan(80);
    const send=()=>post('/v1/discovery/feedback',{events:['seen','open'].map(action=>({action,display:entry.display}))});
    await new Promise(resolve=>setTimeout(resolve,1100));
    await send();
    expect((await pref.get()).get('learning')[0].topics).toContain(entry.topic);
    expect(await signals()).toEqual({recent:expect.arrayContaining([entry.topic]),saved:[]});
    expect((await expiry.get()).exists).toBe(true);
    expect((await ref.get()).get('rows')).toHaveLength(1);
    await send();
    expect((await ref.get()).get('rows')).toHaveLength(1);
    await sweep(db,Date.now()+7*3600000,1);
    expect((await pref.get()).get('learning')).toBeUndefined();
    await preferences(2,false);
    await send();
    expect((await pref.get()).get('learning')).toBeUndefined();
    expect((await ref.get()).exists).toBe(false);
    expect(await signals()).toEqual({recent:[],saved:[]});
    expect((await expiry.get()).exists).toBe(false);
  }finally{
    vi.unstubAllEnvs();
    await Promise.all([account,pref,ref,expiry].map(doc=>doc.delete()));
  }
},30000);
