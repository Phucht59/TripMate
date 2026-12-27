import {randomBytes,randomUUID} from 'node:crypto';
import {initializeApp,deleteApp,type FirebaseApp} from 'firebase/app';
import {connectAuthEmulator,getAuth,signInWithEmailAndPassword} from 'firebase/auth';
import sharp from 'sharp';
import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
import {postcardView,type CardDesign} from '@tripmate/api-contract/journey';
import {createAuthority} from '../index.ts';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../lib/firebase-admin.mjs';

const operation=()=>randomUUID().replaceAll('-','').slice(0,20);
const clients:FirebaseApp[]=[];
async function member(){
  const {auth,db,projectId}=getFirebaseAdmin();
  const name='card'+operation(),email=name+'@example.test',password='local-postcard-fixture';
  const {uid}=await auth.createUser({email,password,emailVerified:true});
  await Promise.all([
    db.doc('members/'+uid).create({enabled:true,status:'active'}),
    db.doc('beta2Accounts/'+uid).create({handle:name,displayName:'An',tastes:[]}),
  ]);
  const client=initializeApp({projectId,apiKey:'emulators-only'},name);
  clients.push(client);
  const service=getAuth(client);
  connectAuthEmulator(service,'http://'+process.env.FIREBASE_AUTH_EMULATOR_HOST,{disableWarnings:true});
  const {user}=await signInWithEmailAndPassword(service,email,password);
  return {uid,token:await user.getIdToken()};
}

type Member=Awaited<ReturnType<typeof member>>;
const placeId='ha-long';
const pose={x:.42,y:.68,rotation:-19,scale:.89};
const design:CardDesign={
  version:1,layout:'paper',tone:3,variation:712,
  layers:[{kind:'text',text:'Lại hẹn ở Hạ Long',font:'pen',color:'#0e3552',label:true,...pose},
    {kind:'stamp',mark:'heart',...pose,x:.2,rotation:21}],
};
const photo=(image:string):CardDesign=>({...design,
  layers:[...design.layers,{kind:'photo',image,frame:'tape',...pose,y:.38}]});
const save=(expected:string,shared=false,art:CardDesign|null=design)=>({
  operationId:operation(),expected,placeId,shared,design:art,
});

describe.skipIf(!usesFirebaseEmulators())('Postcard authorization and artwork on Auth + Firestore emulators',()=>{
  const app=createAuthority({publicBrowsing:true});
  let owner:Member,other:Member;
  beforeAll(async()=>{
    vi.stubEnv('TRIPMATE_SHARED_VISIT','on');
    vi.stubEnv('TRIPMATE_PROFILE_MAP','on');
    [owner,other]=await Promise.all([member(),member()]);
  },30_000);
  afterAll(async()=>{
    vi.unstubAllEnvs();
    await Promise.all(clients.map(client=>deleteApp(client)));
  });

  async function send(path:string,actor?:Member,body?:object){
    return app.request('/v1/postcards/'+path,{
      method:body?'POST':'GET',
      headers:{...(actor && {authorization:'Bearer '+actor.token}),...(body && {'content-type':'application/json'})},
      ...(body && {body:JSON.stringify(body)}),
    });
  }
  async function view(path:string,actor?:Member,body?:object){
    const response=await send(path,actor,body);
    expect(response.status,await response.clone().text()).toBe(200);
    expect(response.headers.get('cache-control')).toContain('no-store');
    return postcardView.parse(await response.json());
  }
  async function denied(status:number,path:string,actor?:Member,body?:object){
    const response=await send(path,actor,body);
    expect(response.status,await response.clone().text()).toBe(status);
    expect(await response.text()).not.toContain('Lại hẹn ở Hạ Long');
  }
  async function checkIn(){
    const {db}=getFirebaseAdmin();
    const ref=db.collection('beta2Posts').doc(),path='post/'+ref.id;
    await ref.create({uid:owner.uid,body:'Lần đầu ra vịnh',kind:'status',createdAt:Date.now(),
      visibility:'public',withdrawn:false,mediaIds:[],placeIds:[placeId],sharedVisit:placeId});
    const {revision}=await view(path,owner);
    return {ref,path,revision,saved:db.doc('beta2Accounts/'+owner.uid+'/postcards/post-'+ref.id)};
  }

  it('does not publish a private design with a public check-in, and revokes a shared design immediately',async()=>{
    const {path,revision}=await checkIn();
    const art=await view(path,owner,save(revision));
    expect(art).toMatchObject({editable:true,shared:false,placeId,design});
    expect(await view(path,owner)).toEqual(art);
    for(const actor of [undefined,other]){
      expect(await view(path,actor)).toEqual({editable:false,revision:'viewer',design:null,shared:false,placeId});
    }
    await denied(401,path,undefined,save(art.revision,true));
    await denied(404,path,other,save(art.revision,true));
    await denied(404,path,owner,{...save(art.revision),placeId:'hoi-an'});
    const live=await view(path,owner,save(art.revision,true));
    for(const actor of [undefined,other]){
      expect(await view(path,actor)).toEqual({editable:false,revision:'viewer',design,shared:true,placeId});
    }
    const withdrawn=await view(path,owner,save(live.revision,false));
    expect(withdrawn.design).toEqual(design);
    expect((await view(path,other)).design).toBeNull();
    expect((await view(path)).design).toBeNull();
  },30_000);

  it('rechecks author blocks, audience, check-in status and withdrawal for every request',async()=>{
    const {path,revision,ref}=await checkIn();
    const {db}=getFirebaseAdmin();
    const block=db.doc('beta2Accounts/'+owner.uid+'/blocks/'+other.uid);
    const follow=db.doc('beta2Accounts/'+other.uid+'/following/'+owner.uid);
    await view(path,owner,save(revision,true));
    expect((await view(path,other)).design).toEqual(design);
    try{
      await block.create({active:true});
      await denied(404,path,other);
      await block.delete();
      await ref.update({visibility:'followers'});
      await denied(404,path);
      await denied(404,path,other);
      await follow.create({active:true});
      expect((await view(path,other)).design).toEqual(design);
      await follow.delete();
      await denied(404,path,other);
      await ref.update({visibility:'private'});
      const privateView=await view(path,owner);
      expect(privateView.shared).toBe(false);
      await denied(422,path,owner,save(privateView.revision,true));
      await ref.update({visibility:'public',sharedVisit:null});
      await denied(404,path,owner);
      await denied(404,path);
      await ref.update({sharedVisit:placeId,withdrawn:true});
      await denied(404,path,owner);
      await denied(404,path);
    }finally{
      await Promise.all([block.delete(),follow.delete()]);
    }
  },30_000);

  it('replays an identical save, rejects conflicting writes and clears the persisted bytes on reset',async()=>{
    const {path,revision,saved}=await checkIn();
    const write=save(revision,true);
    const published=await view(path,owner,write);
    expect(await view(path,owner,write)).toEqual(published);
    await denied(409,path,owner,{...write,shared:false});
    await denied(409,path,owner,save(revision));
    const responses=await Promise.all([save(published.revision),save(published.revision,true,{...design,tone:2})]
      .map(input=>send(path,owner,input)));
    expect(responses.map(r=>r.status).sort()).toEqual([200,409]);
    const current=await view(path,owner);
    expect(current.revision).not.toBe(published.revision);
    expect((await saved.get()).get('artwork')).toBeInstanceOf(Buffer);
    await denied(422,path,owner,save(current.revision,true,null));
    const reset=await view(path,owner,save(current.revision,false,null));
    expect(reset).toMatchObject({editable:true,shared:false,design:null});
    expect((await saved.get()).get('artwork')).toBeNull();
    expect((await view(path)).design).toBeNull();
    await denied(409,path,owner,write);
  },30_000);

  it('rejects broken photo data and remote images without changing a valid design',async()=>{
    const {path,revision}=await checkIn();
    const original=await view(path,owner,save(revision));
    for(const image of ['data:image/webp;base64,AAAA','data:image/jpeg;base64,/9gAAA==','https://example.test/picture.webp']){
      await denied(422,path,owner,save(original.revision,true,photo(image)));
    }
    await denied(422,path,owner,save(original.revision,true,{...design,layers:[{kind:'stamp',mark:'star',...pose,x:2}]}));
    expect(await view(path,owner)).toEqual(original);
    expect((await view(path,other)).design).toBeNull();
  },30_000);

  it('persists a photo above the normal JSON limit, strips JPEG metadata and reuses the WebP on a second save',async()=>{
    const {path,revision,saved}=await checkIn();
    const bytes=await sharp(randomBytes(240*180*3),{raw:{width:240,height:180,channels:3}})
      .withMetadata().jpeg({quality:88}).toBuffer();
    expect(bytes.length).toBeGreaterThan(24*1024);
    const upload=save(revision,true,photo('data:image/jpeg;base64,'+bytes.toString('base64')));
    await denied(404,path,other,upload);
    const first=await view(path,owner,upload);
    expect(await view(path,owner,upload)).toEqual(first);
    expect((await view(path)).design).toEqual(first.design);
    const layer=first.design?.layers.find(l=>l.kind==='photo');
    if(!layer)throw Error('Missing photo layer');
    expect(layer).toMatchObject({...pose,y:.38,frame:'tape'});
    expect(layer.image.startsWith('data:image/webp;base64,')).toBe(true);
    const meta=await sharp(Buffer.from(layer.image.split(',')[1],'base64')).metadata();
    expect(meta).toMatchObject({format:'webp',width:240,height:180});
    expect(meta.exif).toBeUndefined();
    const second=await view(path,owner,save(first.revision,false,first.design));
    expect(second.design).toEqual(first.design);
    expect((await view(path)).design).toBeNull();
    await view(path,owner,save(second.revision,false,null));
    expect((await saved.get()).get('artwork')).toBeNull();
  },30_000);

  it.skipIf(process.env.GCLOUD_PROJECT!=='demo-tripmate-foundation')('keeps a private trip check-in owner-only and revalidates grants, visibility and identity',async()=>{
    const {db}=getFirebaseAdmin();
    const trip=db.collection('beta2Trips').doc();
    const root=db.doc('beta2Accounts/'+owner.uid);
    const access=trip.collection('grants').doc(owner.uid);
    const memory=root.collection('memories').doc();
    const prefs=root.collection('mapSettings').doc('current');
    const path='visit/'+memory.id;
    await Promise.all([
      trip.create({ownerUid:other.uid,state:'OPEN',timezone:'Asia/Ho_Chi_Minh'}),
      access.create({role:'COMPANION',state:'ACTIVE',expiresAt:null}),
      memory.create({tripId:trip.id,stopId:'port',checkInId:operation(),visitedAt:Date.now(),placeId}),
    ]);
    const {revision}=await view(path,owner);
    const art=await view(path,owner,save(revision));
    expect(art).toMatchObject({design,editable:true,shared:false});
    await denied(422,path,owner,save(art.revision,true));
    await denied(404,path);
    await denied(404,path,other);
    await prefs.set({hidden:['visited']});
    await denied(404,path,owner);
    await prefs.set({hidden:[]});
    expect((await view(path,owner)).design).toEqual(design);
    await access.update({role:'VIEWER'});
    await denied(404,path,owner);
    await denied(404,path,owner,save(art.revision));
    await access.update({role:'COMPANION'});
    await memory.update({checkInId:operation()});
    const fresh=await view(path,owner);
    expect(fresh.revision).not.toBe(art.revision);
    expect(fresh.design).toBeNull();
    await denied(409,path,owner,save(art.revision));
  },30_000);
});
