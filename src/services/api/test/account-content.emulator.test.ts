import {execFile} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {deleteApp,initializeApp,type FirebaseApp} from 'firebase/app';
import {connectAuthEmulator,getAuth,signInWithEmailAndPassword} from 'firebase/auth';
import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
import {createAuthority} from '../index.ts';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../lib/firebase-admin.mjs';
import {writeKey} from '../src/accounts.ts';
import {feedbackKey} from '../src/disc/exchange.ts';

const clients:FirebaseApp[]=[];
const key=()=>randomUUID().replaceAll('-','').slice(0,20);
async function createMember(){
  const {auth,db,projectId}=getFirebaseAdmin();
  const handle='acct'+key(),email=handle+'@example.test',password='local-accounts-fixture';
  const {uid}=await auth.createUser({email,password,emailVerified:true});
  await Promise.all([
    db.doc('members/'+uid).create({enabled:true,status:'active'}),
    db.doc('beta2Accounts/'+uid).create({handle,displayName:'An',tastes:[]}),
    db.doc('beta2Profiles/'+handle).create({uid,handle,displayName:'An'}),
  ]);
  const client=initializeApp({projectId,apiKey:'emulators-only'},handle);
  clients.push(client);
  const service=getAuth(client);
  connectAuthEmulator(service,'http://'+process.env.FIREBASE_AUTH_EMULATOR_HOST,{disableWarnings:true});
  const {user}=await signInWithEmailAndPassword(service,email,password);
  return {uid,handle,token:await user.getIdToken()};
}
type Member=Awaited<ReturnType<typeof createMember>>;

describe.skipIf(!usesFirebaseEmulators())('Account content and privacy boundaries',()=>{
  const app=createAuthority({publicBrowsing:true,storiesEnabled:true});
  let author:Member,viewer:Member,outsider:Member;
  beforeAll(async()=>{
    vi.stubEnv('TRIPMATE_ADMIN','off');
    [author,viewer,outsider]=await Promise.all([createMember(),createMember(),createMember()]);
  },30_000);
  afterAll(async()=>{
    vi.unstubAllEnvs();
    await Promise.all(clients.map(client=>deleteApp(client)));
  });

  async function request(actor:Member,path:string,body?:object,status=200){
    const response=await app.request('/v1/'+path,{
      method:body?'POST':'GET',
      headers:{authorization:'Bearer '+actor.token,...(body && {'content-type':'application/json'})},
      ...(body && {body:JSON.stringify(body)}),
    });
    expect(response.status,await response.clone().text()).toBe(status);
    if(path.startsWith('account/export'))expect(response.headers.get('cache-control')).toContain('no-store');
    return response.json();
  }
  const report=(target:object)=>({...target,operationId:key(),reason:'Please review this content.'});
  const download=(actor:Member,group:string,cursor?:string)=>
    request(actor,'account/export?group='+group+(cursor?'&cursor='+cursor:''));

  it('retires survey reads and writes without breaking an older export client',async()=>{
    const ref=getFirebaseAdmin().db.collection('beta2Volunteers').doc(author.uid);
    expect((await ref.get()).exists).toBe(false);
    await request(author,'account/beta',undefined,404);
    await request(author,'account/beta',{action:'join',version:'initial'},404);
    await request(author,'beta/summary',undefined,404);
    expect(await download(author,'beta')).toEqual({items:[],nextCursor:null});
    expect((await ref.get()).exists).toBe(false);
  });

  it('exports only retained stories and own highlight settings, checks visibility before a report',async()=>{
    const {db}=getFirebaseAdmin(),now=Date.now();
    const ids=[key(),key(),key(),key(),key(),key()];
    const base={uid:author.uid,caption:'Personal memory',createdAt:now-99_000_000,expiresAt:now-1,
      photoId:key(),archive:true,privateMarker:'not-for-export'};
    const variants=[{expiresAt:now+3600_000,archive:false},{},{highlightOwner:author.uid,
      highlight:'Sea',highlightOrder:1,highlightCover:true},{archive:false},{withdrawn:true},{uid:viewer.uid}];
    await Promise.all(variants.map((data,i)=>db.doc('beta2Stories/'+ids[i]).create({...base,...data})));
    const result=await download(author,'stories');
    expect(result.items).toHaveLength(3);
    expect(result.items).toEqual(expect.arrayContaining([
      expect.objectContaining({id:ids[0],archive:false,photo:'/v1/stories/'+ids[0]+'/photo'}),
      expect.objectContaining({id:ids[1],archive:true,highlight:null}),
      expect.objectContaining({id:ids[2],highlight:'Sea',highlightOrder:1,highlightCover:true}),
    ]));
    for(const secret of [author.uid,base.photoId,base.privateMarker])expect(JSON.stringify(result)).not.toContain(secret);
    expect((await download(viewer,'stories')).items).toEqual([expect.objectContaining({id:ids[5]})]);
    const target=(i:number)=>report({type:'story',targetId:ids[i]});
    await request(viewer,'account/reports',target(0));
    await request(viewer,'account/reports',target(2));
    for(const i of [1,3,4,5])await request(viewer,'account/reports',target(i),404);
  },30_000);

  it('exports complete books by page without source tokens and limits reports to published designs',async()=>{
    const {db}=getFirebaseAdmin(),place='ha-long';
    const face={version:1,tone:0,layout:'paper',variation:1,layers:[]};
    const inside={...face,variation:2},pages=[{...face,variation:3},{...face,variation:4}];
    for(const placeId of [place,'world-g1880252']){
      const {revision}=await request(author,'check-ins/'+placeId,{});
      await request(author,'postcards/stamp/'+placeId+'?book=1',{
        operationId:key(),expected:revision,placeId,shared:placeId===place,
        audience:placeId===place?'public':'private',design:face,inside,pages,
      });
    }
    const first=await download(author,'postcards');
    expect(first.items).toEqual([expect.objectContaining({placeId:place,design:face,inside,pages})]);
    expect(first.nextCursor).toBeTruthy();
    const next=await download(author,'postcards',first.nextCursor);
    expect(next.items).toEqual([expect.objectContaining({placeId:'world-g1880252',design:face,inside,pages,shared:false})]);
    expect((await download(viewer,'postcards',first.nextCursor)).items).toEqual([]);
    const stamps=await download(author,'checkIns');
    expect(stamps.items).toEqual([place,'world-g1880252'].map(placeId=>({placeId,createdAt:expect.any(Number)})));
    expect((await download(viewer,'checkIns')).items).toEqual([]);
    const targetId=writeKey(author.uid,'stamp-'+place);
    const target={type:'postcard',handle:author.handle,targetId};
    await request(viewer,'account/reports',report(target));
    await request(author,'account/reports',report(target),404);
    await request(viewer,'account/reports',report({...target,targetId:writeKey(author.uid,'stamp-world-g1880252')}),404);
    await db.doc('beta2Accounts/'+author.uid+'/publishedCards/'+targetId).delete();
    await request(viewer,'account/reports',report(target),404);
  },30_000);

  it('accepts idempotent reports only from recipients and never copies a private message',async()=>{
    const {db}=getFirebaseAdmin();
    const thread=db.collection('beta2Threads').doc(),message=thread.collection('messages').doc();
    await thread.create({people:[author.uid,viewer.uid],startedBy:author.uid});
    await message.create({text:'Private message body',uid:author.uid,createdAt:Date.now()});
    const input=report({type:'message',threadId:thread.id,targetId:message.id});
    for(const actor of [author,outsider])await request(actor,'account/reports',input,404);
    await request(viewer,'account/reports',{...input,targetId:key()},404);
    expect(await request(viewer,'account/reports',input)).toEqual({ok:true});
    expect(await request(viewer,'account/reports',input)).toEqual({ok:true});
    await request(viewer,'account/reports',{...input,reason:'A different report'},409);
    const stored=await db.doc('beta2Reports/'+writeKey(viewer.uid,input.operationId)).get();
    expect(stored.get('status')).toBe('requested');
    expect(JSON.stringify(stored.data())).not.toContain('Private message body');
    await thread.update({people:[author.uid]});
    await request(viewer,'account/reports',{...input,operationId:key()},404);
  },30_000);

  it('requires discovery cleanup evidence and resumes interrupted erasure without an Auth record',async()=>{
    const {db,auth}=getFirebaseAdmin(),{uid}=await createMember();
    const cli=fileURLToPath(new URL('../privacy-operator.ts',import.meta.url));
    const run=(action:string,...args:string[])=>promisify(execFile)(process.execPath,
      ['--experimental-strip-types',cli,action,uid,...args]);
    const entry=db.doc('accountDeletionRequests/'+uid);
    const checkpoint=db.doc('discCheckpoints/interest_'+feedbackKey(uid));
    await entry.create({status:'processing'});
    await checkpoint.create({uid,due:Date.now()});
    await db.doc('members/'+uid).delete();
    await db.doc('beta2Accounts/'+uid).delete();
    await auth.deleteUser(uid);
    await expect(run('complete','test-record')).rejects.toHaveProperty('code',1);
    expect((await entry.get()).get('status')).toBe('processing');
    await run('begin');
    expect((await entry.get()).get('discoveryCleanup')).toBe('done');
    expect((await checkpoint.get()).exists).toBe(false);
    await run('begin');
    await run('complete','test-record');
    expect((await entry.get()).get('status')).toBe('completed');
  },30_000);
});
