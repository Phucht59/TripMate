import {randomUUID} from 'node:crypto';
import {deleteApp,initializeApp,type FirebaseApp} from 'firebase/app';
import {connectAuthEmulator,getAuth,signInWithEmailAndPassword} from 'firebase/auth';
import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
import {createAuthority} from '../index.ts';
import {confirmedPostAction,readWithConsent} from '../src/recommendation/feedback.ts';
import {expiryQueue,sweepCommunity} from '../src/recommendation/expiry.ts';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../lib/firebase-admin.mjs';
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

describe.skipIf(!usesFirebaseEmulators())('Community learning respects consent and visible public posts',()=>{
  const app=createAuthority({publicBrowsing:true});
  let author:Member,viewer:Member,outsider:Member;
  beforeAll(async()=>{
    vi.stubEnv('TRIPMATE_ADMIN','off');
    vi.stubEnv('TRIPMATE_COMMUNITY_RANKING','on');
    [author,viewer,outsider]=await Promise.all([createMember(),createMember(),createMember()]);
  },30_000);
  afterAll(async()=>{
    vi.unstubAllEnvs();
    await Promise.all(clients.map(client=>deleteApp(client)));
  });

  const settings='account/community',feedback='community/feedback';
  const ids:string[]=[];
  const post=async(actor:Member,extra:object={})=>{
    const ref=getFirebaseAdmin().db.collection('beta2Posts').doc('zzz-'+key());
    await ref.create({uid:actor.uid,kind:'status',body:'Bình minh ở Hội An',mediaIds:[],visibility:'public',
      placeIds:['hoi-an'],createdAt:Date.now(),...extra});
    ids.push(ref.id);
    return ref.id;
  };
  afterAll(async()=>{
    await Promise.all(ids.map(id=>getFirebaseAdmin().db.doc('beta2Posts/'+id).delete()));
  });

  async function request(actor:Member,path:string,body?:object,method=body?'POST':'GET',status=200){
    const response=await app.request('/v1/'+path,{
      method,headers:{authorization:'Bearer '+actor.token,...(body && {'content-type':'application/json'})},
      ...(body && {body:JSON.stringify(body)}),
    });
    expect(response.status,await response.clone().text()).toBe(status);
    return response.json();
  }
  const profile=(actor:Member)=>getFirebaseAdmin().db.doc('beta2Accounts/'+actor.uid+'/settings/community');
  const enroll=(actor:Member,version=0)=>request(actor,settings,{version,enabled:true,operationId:key()},'PUT');
  const observe=(postId:string,version=1)=>({operationId:key(),version,events:[{postId,action:'read'}]});

  it('has no default history, ignores duplicates, and erases interests across reset, opt-out and delayed packets',async()=>{
    const id=await post(author);
    const ref=profile(viewer);
    expect(await request(viewer,settings)).toEqual({version:0,enabled:false,more:[],less:[]});
    await request(viewer,feedback,observe(id));
    expect((await ref.get()).exists).toBe(false);
    const initial={version:0,enabled:true,operationId:key()};
    expect(await request(viewer,settings,initial,'PUT')).toMatchObject({version:1,enabled:true});
    const seen=observe(id);
    await request(viewer,feedback,seen);
    const stored=(await ref.get()).data();
    expect(stored?.buckets[0].values['Văn hóa']).toBe(1);
    for(const secret of [id,author.uid,'Hội An','hoi-an',viewer.uid])
      expect(JSON.stringify(stored)).not.toContain(secret);
    await request(viewer,feedback,seen);
    expect((await ref.get()).data()).toEqual(stored);
    expect((await request(viewer,settings,initial,'PUT')).more).toContain('Văn hóa');
    const exported=(await request(viewer,'account/export?group=community')).items;
    expect(exported[0].days).toEqual(stored?.buckets);
    expect(exported[0]).not.toHaveProperty('receipts');
    expect((await request(outsider,'account/export?group=community')).items).toEqual([]);
    expect((await enroll(viewer,1)).more).toEqual([]);
    await request(viewer,feedback,observe(id,2));
    expect((await request(viewer,settings)).more).toContain('Văn hóa');
    await request(viewer,settings,{version:2,enabled:false,operationId:key()},'PUT');
    await request(viewer,settings,initial,'PUT',409);
    await request(viewer,feedback,observe(id,2));
    expect((await ref.get()).data()).not.toHaveProperty('buckets');
    expect((await ref.get()).data()).not.toHaveProperty('receipts');
    expect((await getFirebaseAdmin().db.collection(expiryQueue).doc(viewer.uid).get()).exists).toBe(false);
    await enroll(viewer,3);
    await request(viewer,feedback,observe(id,2));
    expect((await ref.get()).data()).not.toHaveProperty('buckets');
  },30_000);

  it('does not attach an earlier action to a later grant even across disable and re-enable',async()=>{
    const member=await createMember(),{db}=getFirebaseAdmin();
    const id=await post(author);
    const ref=db.doc('beta2Accounts/'+member.uid+'/saved/'+id);
    const read=()=>db.runTransaction((tx:FirebaseFirestore.Transaction)=>readWithConsent(tx,ref,member.uid,true));
    const disabled=await read();
    expect(disabled.version).toBeUndefined();
    await enroll(member);
    const enabled=await read();
    expect(enabled.version).toBe(1);
    await request(member,settings,{version:1,enabled:false,operationId:key()},'PUT');
    await enroll(member,2);
    await confirmedPostAction(db,member.uid,id,'plan',disabled.version);
    await confirmedPostAction(db,member.uid,id,'save',enabled.version);
    expect((await profile(member).get()).data()).not.toHaveProperty('buckets');
    expect((await db.collection(expiryQueue).doc(member.uid).get()).exists).toBe(false);
  },30_000);

  it('pages past hidden rows without skipped candidates, rechecks withdrawals, and never accepts a forged editorial flag',async()=>{
    const {db}=getFirebaseAdmin();
    const member=await createMember();
    const prefix='zzz-window-'+key()+'-';
    const id=(i:number)=>prefix+String(i).padStart(2,'0');
    const batch=db.batch();
    const account=db.doc('beta2Accounts/'+member.uid);
    const now=Date.now();
    for(let i=0;i<85;i++){
      const postId=id(i);
      ids.push(postId);
      batch.create(db.doc('beta2Posts/'+postId),{
        uid:i===31?outsider.uid:author.uid,visibility:i===39?'private':'public',
        kind:'status',createdAt:now-i*10000,body:'Đi bộ ngắm biển',mediaIds:[],placeIds:['hoi-an'],
        editorial:true,withdrawn:i===25,
      });
    }
    batch.create(account.collection('hiddenPosts').doc(id(4)),{since:now});
    batch.create(account.collection('blocks').doc(outsider.uid),{since:now});
    await batch.commit();
    const read=(cursor:string)=>request(member,'community?mode=for-you&cursor='+cursor);
    const first=await read(prefix);
    expect(first.nextCursor).toBe(id(23));
    expect(first.items).toHaveLength(23);
    expect(first.items.every((item:{editorial?:true})=>!item.editorial)).toBe(true);
    await db.doc('beta2Posts/'+id(66)).update({withdrawn:true});
    const second=await read(first.nextCursor);
    expect(second.nextCursor).toBe(id(47));
    const third=await read(second.nextCursor);
    expect(third.nextCursor).toBe(id(71));
    const fourth=await read(third.nextCursor);
    const visible=[first,second,third,fourth].flatMap(page=>page.items.map((item:{id:string})=>item.id)).filter(value=>value.startsWith(prefix));
    const expected=Array.from({length:85},(_,i)=>i).filter(i=>![4,25,31,39,66].includes(i)).map(id);
    expect(visible.sort()).toEqual(expected);
  },30_000);

  it('uses fresh follow, heart and two-way block matches for each personalized feed request',async()=>{
    const {db}=getFirebaseAdmin();
    const reader=await createMember();
    const account=db.doc('beta2Accounts/'+reader.uid);
    const prefix='zzz-sparse-'+key()+'-';
    const followed=account.collection('following').doc(author.uid);
    const outgoing=account.collection('blocks').doc(outsider.uid);
    const incoming=db.doc('beta2Accounts/'+author.uid+'/blocks/'+reader.uid);
    const heart=account.collection('hearts').doc(prefix+'1');
    const batch=db.batch();
    for(const [i,actor] of [author,outsider].entries()){
      const id=prefix+i;
      ids.push(id);
      batch.create(db.doc('beta2Posts/'+id),{uid:actor.uid,kind:'status',createdAt:Date.now(),
        body:'Lịch đi Hội An',placeIds:[],mediaIds:[],visibility:i?'public':'followers',heartCount:1});
    }
    batch.create(followed,{since:Date.now()});
    batch.create(heart,{since:Date.now()});
    await batch.commit();
    const read=async()=>{
      const page=await request(reader,'community?mode=for-you&cursor='+prefix);
      return page.items.filter((row:{id:string})=>row.id.startsWith(prefix));
    };
    try{
      expect(await read()).toEqual(expect.arrayContaining([
        expect.objectContaining({id:prefix+'0',hearted:false,feedHint:'following'}),
        expect.objectContaining({id:prefix+'1',hearted:true}),
      ]));
      await Promise.all([outgoing.create({since:Date.now()}),incoming.create({since:Date.now()})]);
      expect(await read()).toEqual([]);
      await Promise.all([outgoing.delete(),incoming.delete(),followed.delete(),heart.delete()]);
      expect(await read()).toEqual([expect.objectContaining({id:prefix+'1',hearted:false})]);
    }finally{
      await Promise.all([outgoing.delete(),incoming.delete(),followed.delete(),heart.delete()]);
    }
  },30_000);

  it('ignores expired topics at read time and sweeps inactive profiles without removing consent',async()=>{
    const {db}=getFirebaseAdmin();
    const member=await createMember();
    await enroll(member);
    const id=await post(author);
    await request(member,feedback,observe(id));
    const queue=db.collection(expiryQueue).doc(member.uid),ref=profile(member);
    expect((await queue.get()).get('due')).toBeGreaterThan(Date.now());
    await ref.update({buckets:[{day:Math.floor(Date.now()/86_400_000)-30,values:{'Văn hóa':4}}],receipts:[]});
    await queue.update({due:Date.now()-10_000});
    expect((await request(member,settings)).more).toEqual([]);
    await sweepCommunity(db);
    const state=(await ref.get()).data();
    expect(state).toMatchObject({enabled:true,version:1});
    expect(state).not.toHaveProperty('buckets');
    expect((await queue.get()).exists).toBe(false);
  },30_000);

  it('rejects fabricated plans, blocked accounts, withdrawn, hidden, own and private posts without recording denied interests',async()=>{
    const db=getFirebaseAdmin().db;
    const hidden=await post(author),blocked=await post(outsider);
    const expected=await request(viewer,settings);
    const version=(await enroll(viewer,expected.version)).version;
    await db.doc('beta2Accounts/'+viewer.uid+'/hiddenPosts/'+hidden).create({since:Date.now()});
    await db.doc('beta2Accounts/'+outsider.uid+'/blocks/'+viewer.uid).create({since:Date.now()});
    const denied=await Promise.all([post(viewer),post(author,{visibility:'private'}),post(author,{withdrawn:true}),
      post(author,{moderationUntil:Date.now()+60000}),post(author,{visibility:'followers'})]);
    const packet={operationId:key(),version,events:[...denied,hidden,blocked,key()].map(postId=>({postId,action:'read'}))};
    await request(viewer,feedback,packet);
    expect((await profile(viewer).get()).data()).not.toHaveProperty('buckets');
    for(const action of ['plan','save'])
      await request(viewer,feedback,{...packet,events:[{postId:hidden,action}]},'POST',422);
  },30_000);

  it('learns from confirmed public-post saves and itinerary additions exactly once without storing private trip data',async()=>{
    const id=await post(author);
    await enroll(outsider);
    const score=async()=>((await profile(outsider).get()).data()?.buckets[0].values['Văn hóa']);
    const bookmark=()=>request(outsider,'saved/post/'+id,{enabled:true},'PUT');
    await bookmark();
    await bookmark();
    expect(await score()).toBe(3);
    await enroll(outsider,1);
    const input={operationId:key(),title:'Private holiday',destination:'Hội An',timezone:'Asia/Ho_Chi_Minh',
      startDate:null,endDate:null,savedPlaceIds:[],postPlaces:{postId:id,placeIds:['hoi-an']}};
    const trip=await request(outsider,'trips',input);
    expect(await score()).toBe(4);
    await request(outsider,'trips',input);
    expect(await score()).toBe(4);
    const snapshot=JSON.stringify((await profile(outsider).get()).data());
    for(const secret of [author.uid,input.title,input.operationId,trip.id,id])expect(snapshot).not.toContain(secret);
  },30_000);
});
