import {randomBytes,randomUUID} from 'node:crypto';
import {initializeApp,deleteApp,type FirebaseApp} from 'firebase/app';
import {connectAuthEmulator,getAuth,signInWithEmailAndPassword} from 'firebase/auth';
import sharp from 'sharp';
import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
import {postcardView,type CardDesign,type CardLayer} from '@tripmate/api-contract/journey';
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
  await db.doc('beta2Profiles/'+name).set({handle:name,uid,displayName:'An'});
  return {uid,name,token:await user.getIdToken()};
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
  const app=createAuthority({publicBrowsing:true,storiesEnabled:true});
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
  async function request(path:string,actor?:Member,method='GET',status=200){
    const response=await app.request('/v1/'+path,{
      method,headers:actor?{authorization:'Bearer '+actor.token}:{},
    });
    expect(response.status,await response.clone().text()).toBe(status);
    expect(response.headers.get('cache-control')).toContain('no-store');
    return response.json();
  }

  it('issues a private stamp once, reopens both faces and only deletes the matching revision',async()=>{
    const {db}=getFirebaseAdmin();
    const route='check-ins/'+placeId,path='stamp/'+placeId;
    await request(route,undefined,'POST',401);
    await request('check-ins/unknown-place',owner,'POST',404);
    await denied(404,path,owner);
    const [a,b]=await Promise.all([request(route,owner,'POST'),request(route,owner,'POST')]);
    expect(a).toEqual(b);
    const issued=postcardView.parse(a);
    expect(issued).toMatchObject({shared:false,editable:true,placeId,design:null});
    expect(await request('check-ins',owner)).toEqual({items:[{placeId,createdAt:issued.createdAt}],nextCursor:null});
    expect(await request('check-ins',other)).toEqual({items:[],nextCursor:null});
    await denied(404,path);
    await denied(404,path,other);
    await denied(422,path,owner,save(issued.revision,true));
    const inside:CardDesign={...design,layout:'letter',layers:[
      {kind:'drawing',color:'#4622ea',thickness:8,lines:[[0,0,1130,820],[320,120]],...pose},
      {kind:'text',color:'#041b1c',text:'Hẹn mùa sau',font:'poster',align:'right',label:true,...pose},
    ]};
    const write={...save(issued.revision),design:{...design,layout:'travel'},inside};
    const saved=await view(path,owner,write);
    expect(saved).toMatchObject({design:write.design,inside,createdAt:issued.createdAt});
    expect(await view(path,owner,write)).toEqual(saved);
    expect(await request(route,owner,'POST')).toEqual(saved);
    expect(await view(path,owner)).toEqual(saved);
    const preview=await view(path+'?side=cover',owner);
    expect(preview).toEqual({...saved,inside:undefined,revision:'preview'});
    await denied(409,path,owner,{...save(preview.revision),inside:null});
    await denied(409,path,owner,save(saved.revision));
    await denied(404,path,other,write);
    await request(route+'?expected='+saved.revision,other,'DELETE',404);
    await request(route+'?expected='+issued.revision,owner,'DELETE',409);
    await request(route+'?expected='+saved.revision,owner,'DELETE');
    expect((await db.doc('beta2Accounts/'+owner.uid+'/postcards/'+path.replace('/','-')).get()).exists).toBe(false);
    await denied(404,path,owner);
    const again=postcardView.parse(await request(route,owner,'POST'));
    expect(again.revision).not.toBe(issued.revision);
    expect(again.design).toBeNull();
    await denied(409,path,owner,write);
    await request(route+'?expected='+again.revision,owner,'DELETE');
  },30_000);

  it('publishes a global book for mutual friends or guests and strips restricted sources from every page',async()=>{
    const {db}=getFirebaseAdmin(),id='world-g1880252';
    const path='stamp/'+id,route='check-ins/'+id,shelf='profiles/'+owner.name+'/postcards';
    const issue=await request(route,owner,'POST');
    const post=db.collection('beta2Posts').doc(),secret=db.collection('beta2Posts').doc();
    const row={uid:owner.uid,kind:'status',createdAt:Date.now(),withdrawn:false,mediaIds:[],placeIds:[]};
    await post.set({...row,visibility:'public',body:'public lake'});
    await secret.set({...row,visibility:'private',body:'private lake'});
    const links:CardDesign={...design,ratio:80,layers:[post,secret].map(ref=>({
      kind:'memory',source:'post',id:ref.id,frame:'tape',...pose,
    }))};
    const write=(expected:string,audience:'public'|'friends'|'private')=>({
      ...save(expected,audience!=='private'),placeId:id,inside:links,pages:[links,{...design,ratio:172}],audience,
    });
    const saved=await view(path+'?book=1',owner,write(issue.revision,'friends'));
    expect(saved.pages).toHaveLength(2);
    expect((await view(path,owner)).memories).toHaveLength(2);
    expect((await view(path+'?side=cover',owner)).pages).toBeUndefined();
    expect((await request(shelf)).items).toEqual([]);
    const inbound=db.doc('beta2Accounts/'+other.uid+'/following/'+owner.uid);
    const outbound=db.doc('beta2Accounts/'+owner.uid+'/following/'+other.uid);
    await inbound.set({since:Date.now()});
    expect((await request(shelf,other)).items).toEqual([]);
    await outbound.set({since:Date.now()});
    const list=await request(shelf,other);
    expect(list.items).toHaveLength(1);
    const full=shelf+'/'+list.items[0].id;
    const friend=await request(full,other);
    expect(friend.editable).toBe(false);
    expect(friend.memories).toHaveLength(1);
    expect(friend.memories[0].id).toBe(post.id);
    expect(JSON.stringify(friend)).not.toContain(secret.id);
    expect(JSON.stringify(friend)).not.toContain('private lake');
    expect(friend.pages[0].ratio).toBe(80);
    await request(full,undefined,'GET',404);
    await outbound.delete();
    await request(full,other,'GET',404);
    const published=await view(path,owner,write(saved.revision,'public'));
    expect((await request(shelf)).items).toHaveLength(1);
    expect((await request(full)).memories[0].id).toBe(post.id);
    const block=db.doc('beta2Accounts/'+owner.uid+'/blocks/'+other.uid);
    await block.set({since:Date.now()});
    await request(full,other,'GET',404);
    await request(shelf,other,'GET',404);
    await block.delete();
    await post.update({visibility:'private'});
    expect((await request(full)).memories).toEqual([]);
    expect((await request(full)).pages[0].layers).toEqual([]);
    const hidden=await view(path,owner,write(published.revision,'private'));
    await request(full,undefined,'GET',404);
    expect((await request(shelf)).items).toEqual([]);
    await denied(422,path,owner,{...write(hidden.revision,'public'),pages:Array(8).fill(design)});
    await denied(422,path,owner,{...write(hidden.revision,'friends'),inside:{...design,ratio:9999}});
    await denied(409,path,owner,{...save(hidden.revision),placeId:id,inside:design});
    await request(route+'?expected='+hidden.revision,owner,'DELETE');
    expect((await db.collection('beta2Accounts/'+owner.uid+'/postcards/stamp-'+id+'/pages').get()).size).toBe(0);
    await inbound.delete();await post.delete();await secret.delete();
  },30_000);

  it('paginates only this owner’s lightweight stamps with a deterministic tie break',async()=>{
    const {db}=getFirebaseAdmin();
    const collection=db.collection('beta2Accounts/'+other.uid+'/checkIns');
    const rows=Array.from({length:27},(_,i)=>collection.doc('p'+(100+i)));
    await Promise.all(rows.map(ref=>ref.create({createdAt:22,token:operation()})));
    const first=await request('check-ins',other);
    expect(first.items).toHaveLength(24);
    const second=await request('check-ins?cursor='+first.nextCursor,other);
    expect(second.nextCursor).toBeNull();
    expect([...first.items,...second.items]).toEqual(rows.map(ref=>({createdAt:22,placeId:ref.id})).reverse());
    expect(await request('check-ins',owner)).toEqual({items:[],nextCursor:null});
    await request('check-ins?cursor='+first.nextCursor,owner,'GET',409);
  },30_000);

  it('hydrates only authorized memories and never persists captions, paths or source images',async()=>{
    const {db}=getFirebaseAdmin();
    const {path,revision,saved}=await checkIn();
    const own=db.collection('beta2Posts').doc(),foreign=db.collection('beta2Posts').doc();
    const story=db.collection('beta2Stories').doc(),media=db.collection('beta2Media').doc();
    const cover=db.collection('beta2Media').doc(),now=Date.now();
    const post={body:'Bí mật trên đảo',kind:'photo',createdAt:now,
      visibility:'private',withdrawn:false,mediaIds:[cover.id],placeIds:[]};
    await Promise.all([
      own.create({...post,uid:owner.uid}),
      foreign.create({...post,uid:other.uid,visibility:'public',kind:'status',mediaIds:[]}),
      story.create({uid:owner.uid,createdAt:now-90000000,photoId:media.id,caption:'Sóng đêm',archive:true,expiresAt:now-10}),
      media.create({uid:owner.uid,storyId:story.id}),cover.create({uid:owner.uid,postId:own.id}),
    ]);
    const postMemory={id:own.id,source:'post',text:post.body,image:'/v1/posts/'+own.id+'/media/'+cover.id,createdAt:now};
    const storyMemory={id:story.id,source:'story',text:'Sóng đêm',image:'/v1/stories/'+story.id+'/photo',createdAt:now-90000000};
    const picker='postcard-memories?kind=';
    expect((await request(picker+'post',owner)).items).toContainEqual(postMemory);
    expect((await request(picker+'story',owner)).items).toEqual([storyMemory]);
    expect((await request(picker+'story',other)).items).toEqual([]);
    await request(picker+'post',undefined,'GET',401);
    const memory=(source:'story'|'post',id:string):CardLayer=>({
      kind:'memory',source,id,frame:'ink',crop:{x:-.7,y:.65,zoom:2.3},...pose,
    });
    const front:CardDesign={...design,layers:[memory('post',own.id)]};
    const inside:CardDesign={...design,layers:[memory('story',story.id),memory('post',own.id)]};
    const input={...save(revision,false,front),inside};
    await denied(422,path,owner,{...input,shared:true});
    await denied(422,path,owner,{...input,design:{...front,layers:[memory('post',foreign.id)]}});
    await denied(422,path,owner,{...input,inside:{...inside,layers:[{...memory('story',story.id),text:'forged'}]}});
    const value=await view(path,owner,input);
    expect(value.memories).toEqual([postMemory,storyMemory]);
    expect((await view(path+'?side=cover',owner)).memories).toEqual([postMemory]);
    expect(await view(path,owner,input)).toEqual(value);
    const disabled=createAuthority({publicBrowsing:true,storiesEnabled:false});
    const headers={authorization:'Bearer '+owner.token};
    expect((await disabled.request('/v1/'+picker+'story',{headers})).status).toBe(404);
    const gated=await disabled.request('/v1/postcards/'+path,{headers});
    expect(postcardView.parse(await gated.json()).memories).toEqual([postMemory]);
    const bytes=(await saved.get()).data()!;
    expect(bytes.artwork.toString()+bytes.inside.toString()).not.toMatch(/Sóng đêm|Bí mật|\/v1\//);
    expect(await view(path,other)).toEqual({editable:false,revision:'viewer',shared:false,placeId,design:null});
    await Promise.all([media.update({retiring:true}),cover.update({removedAt:now})]);
    expect((await view(path,owner)).memories).toEqual([]);
    await Promise.all([media.update({retiring:false}),cover.update({removedAt:null})]);
    await own.update({body:'Chuyện đã sửa'});
    await story.update({archive:false});
    const updated=await view(path,owner);
    expect(updated.memories).toEqual([{...postMemory,text:'Chuyện đã sửa'}]);
    expect((await request(picker+'story',owner)).items).toEqual([]);
    await denied(422,path,owner,{...input,expected:value.revision,operationId:operation()});
    await story.update({archive:true,withdrawn:true});
    await own.update({withdrawn:true});
    expect((await view(path,owner)).memories).toEqual([]);
    const reset=await view(path,owner,{...save(value.revision,false,null),inside:null});
    expect(reset.design).toBeNull();
    expect((await saved.get()).get('inside')).toBeNull();
  },30_000);

  it('guards both sides of a public card and validates stroke, image and crop limits before saving',async()=>{
    const {path,revision}=await checkIn();
    const stroke={kind:'drawing',...pose,color:'#ea7655',thickness:12};
    const invalid=[
      [{...stroke,lines:[[1,2,3]]}],
      [{...stroke,lines:[[1,1501]]}],
      [{...stroke,lines:[Array(4000).fill(1)]},{...stroke,lines:[[2,3]]}],
      photo('data:image/webp;base64,AAAA').layers,
      [{kind:'photo',...pose,frame:'round',image:'data:image/webp;base64,AAAA',crop:{zoom:4.1,x:0,y:0}}],
    ];
    for(const layers of invalid)await denied(422,path,owner,{...save(revision,true),inside:{...design,layers}});
    const inside:CardDesign={...design,layout:'plain'};
    const published=await view(path,owner,{...save(revision,true),inside});
    expect((await view(path)).inside).toEqual(inside);
    expect((await view(path+'?side=cover')).inside).toBeUndefined();
    await denied(409,path,owner,save(published.revision,true));
    await view(path,owner,{...save(published.revision),inside});
    expect((await view(path)).inside).toBeUndefined();
  },30_000);

  it('accepts three cropped photos on each face without relaxing limits for unrelated requests',async()=>{
    const {path,revision}=await checkIn();
    const bytes=await sharp(randomBytes(400*400*3),{raw:{width:400,height:400,channels:3}})
      .webp({quality:75}).toBuffer();
    const image='data:image/webp;base64,'+bytes.toString('base64');
    const large:CardDesign={...design,layers:[...design.layers,...Array.from({length:3},(_,i):CardLayer=>({
      ...pose,x:i*.25,kind:'photo',image,frame:'round',crop:{x:i-1,y:0,zoom:2},
    }))]};
    const write={...save(revision,false,large),inside:large};
    expect(JSON.stringify(write).length).toBeGreaterThan(500*1024);
    const result=await view(path,owner,write);
    expect(result).toMatchObject({design:large,inside:large});
    expect(await view(path,owner)).toEqual(result);
    const preview=await view(path+'?side=cover',owner);
    expect(JSON.stringify(preview).length).toBeLessThan(JSON.stringify(result).length*.51);
    const oversize=await app.request('/v1/check-ins/'+placeId,{
      method:'POST',headers:{authorization:'Bearer '+owner.token,'content-type':'application/json'},
      body:JSON.stringify(write),
    });
    expect(oversize.status).toBe(413);
    await denied(413,path,owner,{...write,extra:'x'.repeat(500*1024)});
  },30_000);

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
