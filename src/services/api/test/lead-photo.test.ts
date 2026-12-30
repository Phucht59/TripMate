import {afterEach,expect,it,vi} from 'vitest';
import {createDecipheriv,createHash,randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import type {DocumentData} from 'firebase-admin/firestore';
import sharp from 'sharp';
import {firstAlbumAccept,leadFeedRepresentation,feedPhotoRepresentation} from '@tripmate/api-contract/social';
import {createAuthority} from '../index.ts';
import {leadStream} from '../src/lead-photo.ts';
import * as regional from '../src/regional-preview.ts';

afterEach(()=>{
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const feed='/v1/community?mode=for-you';
const account='/v1/account?feed=for-you';
const auth={authorization:'Bearer '+'a'.repeat(100)};
const accept=leadFeedRepresentation;
const mediaPath='beta2Media/image';
const file=await readFile(new URL('../../../apps/web/public/assets/catalog/ha-long.webp',import.meta.url));
const preview=await sharp(file).resize({width:840,height:1200,fit:'inside',withoutEnlargement:true})
  .webp({quality:77,effort:1}).toBuffer();

function fixture(asset=file){
  vi.stubEnv('TRIPMATE_LEAD_PHOTO','on');
  vi.stubEnv('TRIPMATE_ADMIN','off');
  vi.stubEnv('TRIPMATE_RANKED_FEED','on');
  vi.stubEnv('VERCEL',undefined);
  vi.stubEnv('TRIPMATE_MEDIA_SIGNING_KEY',undefined);
  vi.stubEnv('TRIPMATE_MEDIA_SUPABASE_URL','https://storage.example.test');
  vi.stubEnv('TRIPMATE_MEDIA_SUPABASE_KEY','fixture');
  let release!:()=>void;
  const pending=new Promise<void>(resolve=>{release=resolve});
  const getFile=vi.fn(async()=>{
    await pending;
    return new Response(asset,{headers:{'content-type':'image/webp'}});
  });
  vi.stubGlobal('fetch',getFile);
  const data=new Map<string,DocumentData>([
    ['members/linh',{enabled:true}],['members/mai',{enabled:true}],
    ['beta2Accounts/mai',{handle:'mai',displayName:'Mai',tastes:[]}],
    ['beta2Accounts/linh',{handle:'linh',displayName:'Linh',tastes:[]}],
    ['beta2Posts/first',{uid:'linh',visibility:'public',kind:'photo',body:'Mùa hè\nở Hạ Long',createdAt:1,
      mediaIds:['image'],placeIds:[]}],
    [mediaPath,{bytes:asset.length,sha256:createHash('sha256').update(asset).digest('hex'),postId:'first'}],
  ]);
  const reads:string[]=[];
  const hooks:{onPosts?:()=>Promise<void>;onBatch?:(paths:string[])=>void}={};
  const doc=(path:string)=>({path,id:path.split('/').at(-1)!,collection:(name:string)=>collection(path+'/'+name),
    get:async()=>snapshot(path)});
  function snapshot(path:string){
    const row=structuredClone(data.get(path));
    if(row && path.startsWith('beta2EditorialFiles/') && row.file)row.file=Buffer.from(row.file);
    return {id:doc(path).id,ref:doc(path),exists:!!row,data:()=>row,get:(key:string)=>row?.[key]};
  }
  function collection(path:string){
    let limit=Infinity,after='';
    return {doc:(name:string)=>doc(path+'/'+name),where(){return this},limit(n:number){limit=n;return this},orderBy(){return this},
      startAfter(id:string){after=id;return this},select(){return this},async get(){
        if(path==='beta2Posts')await hooks.onPosts?.();
        const keys=[...data.keys()].filter(k=>k.slice(0,k.lastIndexOf('/'))===path).sort();
        const start=after?keys.indexOf(path+'/'+after)+1:0;
        const docs=keys.slice(start,start+limit).map(snapshot);
        return {docs,size:docs.length};
      }};
  }
  const db={doc,collection,async getAll(...refs:{path:string}[]){
    hooks.onBatch?.(refs.map(r=>r.path));
    reads.push(...refs.map(r=>r.path));
    return refs.map(r=>snapshot(r.path));
  }};
  const admin=()=>({auth:{verifyIdToken:async()=>({uid:'mai',email_verified:true,firebase:{sign_in_provider:'password'}})},db});
  const app=createAuthority({publicBrowsing:true,admin:admin as unknown as NonNullable<Parameters<typeof createAuthority>[0]>['admin']});
  return {app,data,reads,getFile,release,hooks};
}

it('delivers the same detailed large cover on independent readers without changing the original or other slides',async()=>{
  const source=await readFile(new URL('../../../apps/web/public/assets/catalog/dai-noi.webp',import.meta.url));
  const resized=()=>sharp(source).resize({width:840,height:1200,fit:'inside',withoutEnlargement:true});
  const standard=await resized().webp({quality:77,effort:1}).toBuffer();
  const expected=await resized().webp({preset:'text',quality:78,effort:4}).toBuffer();
  expect(expected.length).toBeLessThan(standard.length);
  const pixels=async(buf:Buffer)=>{const {width,height}=await sharp(buf).metadata();return [width,height]};
  expect(await pixels(expected)).toEqual(await pixels(standard));
  vi.stubEnv('TRIPMATE_DETAIL_COVER','on');
  const initial=fixture(source);
  initial.release();
  const frame=Buffer.from(await (await initial.app.request(feed,{headers:{accept:firstAlbumAccept}})).arrayBuffer());
  expect(frame.subarray(frame.indexOf(10,frame.indexOf(10)+1)+1).equals(expected)).toBe(true);
  async function direct(first:boolean,accept:string){
    const {app,release,data}=fixture(source);
    if(!first)data.get('beta2Posts/first')!.mediaIds=['another','image'];
    release();
    const response=await app.request('/v1/posts/first/media/image',{headers:{accept}});
    expect(response.status).toBe(200);
    return Buffer.from(await response.arrayBuffer());
  }
  expect((await direct(true,feedPhotoRepresentation)).equals(expected)).toBe(true);
  expect((await direct(false,feedPhotoRepresentation)).equals(standard)).toBe(true);
  expect((await direct(true,'image/webp')).equals(source)).toBe(true);
  vi.stubEnv('TRIPMATE_DETAIL_COVER','off');
  expect((await direct(true,feedPhotoRepresentation)).equals(standard)).toBe(true);
});

it('overlaps only a warm public opening and never reuses an author grant',async()=>{
  const {app,data,reads,release,hooks}=fixture();
  vi.stubEnv('TRIPMATE_GUEST_PARALLEL','on');
  vi.stubEnv('TRIPMATE_COMMUNITY_RANKING','on');
  release();
  const open=()=>app.request(feed,{headers:{accept:firstAlbumAccept}});
  await (await open()).arrayBuffer();
  reads.length=0;
  data.set('members/linh',{enabled:false});
  const trace:string[]=[];
  hooks.onPosts=async()=>{
    trace.push('started');
    await new Promise(resolve=>setTimeout(resolve,5));
    trace.push('returned');
  };
  hooks.onBatch=()=>trace.push('batch');
  expect((await (await open()).json()).items).toEqual([]);
  expect(trace).toEqual(['started','batch','returned']);
  expect(reads.filter(key=>key===mediaPath)).toHaveLength(1);
  expect(reads.filter(key=>key==='members/linh')).toHaveLength(1);
  data.set('members/linh',{enabled:true});
  await (await open()).arrayBuffer();
  trace.length=0;
  await (await app.request(feed)).arrayBuffer();
  expect(trace).toEqual(['started','returned','batch']);
  trace.length=0;
  vi.stubEnv('TRIPMATE_GUEST_PARALLEL','off');
  await (await open()).arrayBuffer();
  expect(trace.slice(0,3)).toEqual(['started','returned','batch']);
});

it('looks up new paths and drops a detached album even when the old paths still exist',async()=>{
  const {app,data,release,reads}=fixture();
  release();
  const open=()=>app.request(feed,{headers:{accept:firstAlbumAccept}});
  await (await open()).arrayBuffer();
  reads.length=0;
  data.set('beta2Posts/first',{...data.get('beta2Posts/first'),uid:'mai',mediaIds:['other']});
  data.set('beta2Media/other',{...data.get(mediaPath),postId:'another'});
  const response=await open();
  expect(response.status).toBe(200);
  expect((await response.json()).items).toEqual([]);
  expect(reads).toContain('members/mai');
  expect(reads).toContain('beta2Media/other');
});

function textFirst(){
  const setup=fixture();
  setup.data.set('beta2Posts/text',{uid:'linh',visibility:'public',kind:'status',body:'Chào cả nhà!',
    createdAt:Date.now(),mediaIds:[],placeIds:[]});
  return setup;
}

it('only unlocks a byte-identical, still authorized editorial cover',async()=>{
  const source=await readFile(new URL('../../../apps/web/public/assets/catalog/dai-noi.webp',import.meta.url));
  const {app,data,release,hooks}=fixture(source);
  vi.stubEnv('TRIPMATE_PREVIEW_KEY',randomBytes(32).toString('hex'));
  const uid='tm-ed-v1-'+'b'.repeat(20);
  const run=async (offer:string)=>{
    const response=await app.request(feed,{headers:{accept:firstAlbumAccept+';cover='+offer}});
    const frame=Buffer.from(await response.arrayBuffer());
    const start=frame.indexOf(10)+1,end=frame.indexOf(10,start);
    return {header:end<0?'':frame.toString('ascii',start,end),body:frame.subarray(end+1)};
  };
  release();
  const regular=await run('seal');
  expect(regular.header).toMatch(/^feed /);
  data.set('beta2Accounts/'+uid,data.get('beta2Accounts/linh')!);
  data.set('members/'+uid,{enabled:true});
  const post=data.get('beta2Posts/first')!;
  post.uid=uid;
  const identity=data.get(mediaPath)!;
  Object.assign(identity,{uid,editorialFile:true,editionKey:'vol-1'});
  data.set('beta2EditorialFiles/image',{...identity,file:source});
  const sealed=await run('seal');
  expect(sealed.header).toBe('sealed '+(regular.body.length+44));
  expect(sealed.body.includes(regular.body)).toBe(false);
  const marker=sealed.body.subarray(0,16);
  const current=marker.toString('hex');
  const unlock=await run(current);
  expect(unlock.header).toBe('unlock 32');
  const decipher=createDecipheriv('aes-256-gcm',unlock.body,sealed.body.subarray(16,28));
  decipher.setAAD(marker);
  decipher.setAuthTag(sealed.body.subarray(-16));
  expect(Buffer.concat([decipher.update(sealed.body.subarray(28,-16)),decipher.final()]).equals(regular.body)).toBe(true);
  expect((await run('0'.repeat(32))).body.equals(regular.body)).toBe(true);
  vi.stubEnv('TRIPMATE_EDITORIAL_COVER','off');
  expect((await run(current)).header).toMatch(/^feed /);
  vi.stubEnv('TRIPMATE_EDITORIAL_COVER','on');
  hooks.onBatch=paths=>{
    if(paths.includes('beta2Posts/first'))post.withdrawn=true;
  };
  expect((await run(current)).header).toBe('');
  expect((await run('seal')).header).toBe('');
});

it.each([[feed,false],[feed,true],[account,true]] as const)('attaches the first album after text with explicit opt-in on %s (member %s)',async(path,signed)=>{
  const {app,getFile,release}=textFirst();
  const headers=signed?auth:{};
  const legacy=await app.request(path,{headers:{...headers,accept}});
  expect(legacy.headers.get('content-type')).toContain('application/json');
  const page=await legacy.json();
  const rows=(page.openingFeed??page).items;
  expect(rows.map((row:{id:string})=>row.id)).toEqual(['text','first']);
  expect(getFile).not.toHaveBeenCalled();
  const response=await app.request(path,{headers:{...headers,accept:firstAlbumAccept}});
  expect(response.headers.get('content-type')).toBe(accept);
  const reader=response.body!.getReader();
  expect(Buffer.from((await reader.read()).value!).toString()).toBe(JSON.stringify(page)+'\n');
  release();
  expect(Buffer.from((await reader.read()).value!).toString()).toBe('feed@1 '+preview.length+'\n');
  expect(Buffer.from((await reader.read()).value!).equals(preview)).toBe(true);
  expect((await reader.read()).done).toBe(true);
  expect(getFile).toHaveBeenCalledTimes(1);
});

it('does not skip a restricted first album to attach a later public one',async()=>{
  const {app,data,getFile}=textFirst();
  data.set('beta2Accounts/mai/following/linh',{});
  data.set('beta2Posts/restricted',{uid:'linh',visibility:'followers',kind:'photo',body:'Bạn bè',
    createdAt:Date.now()-1000,mediaIds:['private'],placeIds:[]});
  data.set('beta2Media/private',{...data.get(mediaPath),postId:'restricted'});
  const response=await app.request(account,{headers:{...auth,accept:firstAlbumAccept}});
  expect(response.headers.get('content-type')).toContain('application/json');
  expect((await response.json()).openingFeed.items.map((row:{id:string})=>row.id)).toEqual(['text','restricted','first']);
  expect(getFile).not.toHaveBeenCalled();
});

it('rechecks a later first album even if the visitor was allowed at ranking time',async()=>{
  const {app,data,release}=textFirst();
  const response=await app.request(account,{headers:{...auth,accept:firstAlbumAccept}});
  expect(response.headers.get('content-type')).toBe(accept);
  const reader=response.body!.getReader();
  expect((await reader.read()).done).toBe(false);
  data.set('beta2Accounts/linh/blocks/mai',{});
  release();
  expect((await reader.read()).done).toBe(true);
});

it.each([[feed,false],[feed,true],[account,true]] as const)('streams %s (member %s) before storage and reuses identical image bytes',async(path,signed)=>{
  const {app,reads,release,getFile}=fixture();
  const headers=signed?auth:{};
  const ordinary=await app.request(path,{headers});
  expect(ordinary.status).toBe(200);
  const json=await ordinary.json();
  expect(getFile).not.toHaveBeenCalled();
  reads.length=0;
  const response=await app.request(path,{headers:{...headers,accept}});
  expect(response.headers.get('content-type')).toBe(accept);
  expect(response.headers.get('vary')).toBe('Origin, Accept');
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  const reader=response.body!.getReader();
  const line=Buffer.from((await reader.read()).value!).toString();
  expect(line).toBe(JSON.stringify(json)+'\n');
  expect(reads.filter(path=>path===mediaPath)).toHaveLength(1);
  release();
  const header=Buffer.from((await reader.read()).value!).toString();
  const bytes=Buffer.from((await reader.read()).value!);
  expect(header).toBe('feed '+bytes.length+'\n');
  expect((await reader.read()).done).toBe(true);
  expect(reads.filter(path=>path===mediaPath)).toHaveLength(2);
  const normal=await app.request('/v1/posts/first/media/image',{headers:{...headers,accept:feedPhotoRepresentation}});
  expect(normal.status).toBe(200);
  expect(bytes.equals(Buffer.from(await normal.arrayBuffer()))).toBe(true);
  expect(getFile).toHaveBeenCalledTimes(1);
});

it.each([
  ['beta2Posts/first',{visibility:'followers'}],['beta2Posts/first',{withdrawn:true}],
  ['beta2Posts/first',{mediaIds:[]}],[mediaPath,{retiring:true}],[mediaPath,{sha256:'invalid'}],
  ['members/mai',{enabled:false}],['members/linh',{enabled:false}],
  ['beta2Accounts/linh/blocks/mai',{}],['beta2Accounts/mai/blocks/linh',{}],
] as const)('does not stream a withdrawn photo after %s changes to %j',async(path,change)=>{
  const {app,data,release}=fixture();
  const response=await app.request(account,{headers:{...auth,accept}});
  const reader=response.body!.getReader();
  expect(response.headers.get('content-type')).toBe(accept);
  expect((await reader.read()).done).toBe(false);
  data.set(path,{...data.get(path),...change});
  release();
  expect((await reader.read()).done).toBe(true);
});

async function pendingRegional(afterDeadline=false){
  const fixtureData=fixture();
  const {app,reads}=fixtureData;
  let finish!:(value:Buffer|undefined)=>void;
  const pending=new Promise<Buffer|undefined>(resolve=>{finish=resolve});
  let origin:Promise<unknown>|undefined;
  const read=vi.fn((fallback?:{start:()=>Promise<unknown>})=>{
    if(!afterDeadline || !fallback)return pending;
    origin=fallback.start();
    return Promise.race([pending,origin.then(()=>undefined)]);
  });
  const save=vi.fn((bytes:Buffer)=>bytes.length && reads.filter(path=>path===mediaPath).length);
  const cache=vi.spyOn(regional,'regionalPreview').mockReturnValue({read,save});
  const response=await app.request(account,{headers:{...auth,accept}});
  expect(response.headers.get('content-type')).toBe(accept);
  const reader=response.body!.getReader();
  const line=Buffer.from((await reader.read()).value!).toString();
  expect(JSON.parse(line).openingFeed.items[0].mediaIds).toEqual(['image']);
  await vi.waitFor(()=>expect(read).toHaveBeenCalledTimes(1));
  expect(cache).toHaveBeenCalledWith('first','image',expect.objectContaining({
    bytes:file.length,sha256:createHash('sha256').update(file).digest('hex'),
  }));
  expect(reads.filter(path=>path===mediaPath)).toHaveLength(1);
  return {...fixtureData,finish,save,reader,origin};
}

it('serves a regional preview to an eligible member only after a fresh access check',async()=>{
  const {finish,save,reader,reads,getFile}=await pendingRegional();
  const start=reads.length;
  finish(preview);
  expect(Buffer.from((await reader.read()).value!).toString()).toBe('feed '+preview.length+'\n');
  expect(Buffer.from((await reader.read()).value!).equals(preview)).toBe(true);
  expect((await reader.read()).done).toBe(true);
  expect(reads.slice(start)).toEqual(expect.arrayContaining([
    'beta2Posts/first',mediaPath,'members/mai','members/linh',
    'beta2Accounts/linh/blocks/mai','beta2Accounts/mai/blocks/linh',
  ]));
  expect(getFile).not.toHaveBeenCalled();
  expect(save).not.toHaveBeenCalled();
});

it.each(['preview','origin','late miss','revoked','blocked','replaced'])(
  'checks the winner of an overlapping regional and origin read once (%s)',async mode=>{
    const {getFile,data,reads,release,finish,save,reader,origin}=await pendingRegional(true);
    await vi.waitFor(()=>expect(getFile).toHaveBeenCalledTimes(1));
    const mark=reads.length;
    if(mode==='revoked')data.set('beta2Posts/first',{...data.get('beta2Posts/first'),withdrawn:true});
    if(mode==='blocked')data.set('beta2Accounts/mai/blocks/linh',{});
    if(mode==='replaced')data.set(mediaPath,{...data.get(mediaPath),sha256:'f'.repeat(64)});
    if(mode==='late miss')finish(undefined);
    if(mode==='origin' || mode==='late miss')release();
    else finish(preview);
    try{
      if(['revoked','blocked','replaced'].includes(mode)){
        expect((await reader.read()).done).toBe(true);
        expect(save).not.toHaveBeenCalled();
      }else{
        expect(Buffer.from((await reader.read()).value!).toString()).toBe('feed '+preview.length+'\n');
        expect(Buffer.from((await reader.read()).value!).equals(preview)).toBe(true);
        expect((await reader.read()).done).toBe(true);
        expect(save).toHaveBeenCalledTimes(mode==='preview'?0:1);
      }
      expect(reads.slice(mark).filter(p=>p===mediaPath)).toHaveLength(1);
      expect(getFile).toHaveBeenCalledTimes(1);
    }finally{
      release();
      finish(undefined);
      // Do not let the losing read occupy an encoder in the next case.
      const result=await origin;
      if(mode!=='origin' && mode!=='late miss')expect(result).toMatchObject({preview:undefined});
    }
  });

it('retains a shared download for another active reader when the regional preview wins',async()=>{
  const {app,reader,release,finish,getFile,origin}=await pendingRegional(true);
  await vi.waitFor(()=>expect(getFile).toHaveBeenCalledOnce());
  finish(preview);
  expect(Buffer.from((await reader.read()).value!).toString()).toBe('feed '+preview.length+'\n');
  expect(Buffer.from((await reader.read()).value!).equals(preview)).toBe(true);
  expect((await reader.read()).done).toBe(true);
  vi.spyOn(regional,'regionalPreview').mockReturnValue(undefined);
  const live=await app.request(feed,{headers:{accept}});
  const joined=live.body!.getReader();
  expect((await joined.read()).done).toBe(false);
  release();
  expect(await origin).toMatchObject({preview:undefined});
  expect(Buffer.from((await joined.read()).value!).toString()).toBe('feed '+preview.length+'\n');
  expect(Buffer.from((await joined.read()).value!).equals(preview)).toBe(true);
  expect((await joined.read()).done).toBe(true);
  expect(getFile).toHaveBeenCalledOnce();
});

it.each([
  ['beta2Posts/first',{visibility:'followers'}],['beta2Posts/first',{mediaIds:['other','image']}],
  ['beta2Posts/first',{withdrawn:true}],['members/mai',{enabled:false}],['beta2Accounts/linh/blocks/mai',{}],
  [mediaPath,{retiring:true}],[mediaPath,{sha256:'f'.repeat(64)}],
] as const)('discards a regional hit on concurrent changes at %s %j',async(path,change)=>{
  const {data,finish,save,reader,getFile}=await pendingRegional();
  data.set(path,{...data.get(path),...change});
  finish(preview);
  expect((await reader.read()).done).toBe(true);
  expect(getFile).not.toHaveBeenCalled();
  expect(save).not.toHaveBeenCalled();
});

it.each([false,true])('writes the storage derivative only after rechecking a regional miss (revoked %s)',async revoked=>{
  const {data,finish,release,save,reader,getFile}=await pendingRegional();
  finish(undefined);
  await vi.waitFor(()=>expect(getFile).toHaveBeenCalledTimes(1));
  expect(save).not.toHaveBeenCalled();
  if(revoked)data.set('beta2Accounts/mai/blocks/linh',{});
  release();
  if(revoked){
    expect((await reader.read()).done).toBe(true);
    expect(save).not.toHaveBeenCalled();
  }else{
    const header=Buffer.from((await reader.read()).value!).toString();
    const image=Buffer.from((await reader.read()).value!);
    expect(header).toBe('feed '+image.length+'\n');
    expect((await reader.read()).done).toBe(true);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0][0].equals(image)).toBe(true);
    expect(save.mock.results[0].value).toBe(2);
  }
});

it('repairs an explicit regional miss from a ready file without another origin download',async()=>{
  const {app,release,getFile,reads}=fixture();
  const check=vi.fn(async()=>undefined);
  const save=vi.fn(()=>reads.filter(path=>path===mediaPath).length);
  const cache=vi.spyOn(regional,'regionalPreview').mockReturnValue(undefined);
  release();
  const open=async()=>Buffer.from(await (await app.request(feed,{headers:{accept}})).arrayBuffer());
  const first=await open();
  cache.mockReturnValue({read:check,save});
  reads.length=0;
  expect((await open()).equals(first)).toBe(true);
  expect(getFile).toHaveBeenCalledTimes(1);
  expect(save).toHaveBeenCalledTimes(1);
  expect(save.mock.results[0].value).toBe(2);
});

it('avoids transferring a distant photo behind three text posts',async()=>{
  const {app,data,getFile}=textFirst();
  for(const id of ['newer','latest'])data.set('beta2Posts/'+id,{...data.get('beta2Posts/text')});
  const response=await app.request(feed,{headers:{accept:firstAlbumAccept}});
  expect(response.headers.get('content-type')).toContain('application/json');
  expect((await response.json()).items).toHaveLength(4);
  expect(getFile).not.toHaveBeenCalled();
});

it('returns normal JSON for filters, cursor, disabled, non-public, and nonspecific Accept',async()=>{
  const {app,data,getFile}=fixture();
  const cache=vi.spyOn(regional,'regionalPreview').mockReturnValue(undefined);
  async function json(path:string,variant=accept){
    const response=await app.request(path,{headers:{...auth,accept:variant}});
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('application/json');
  }
  for(const suffix of ['&restore=1','&cursor=first','&query=beach'])await json(feed+suffix);
  expect((await app.request(feed+'&mode=for-you',{headers:{accept}})).status).toBe(422);
  await json(feed,'*/*');
  await json(feed,accept+', application/json');
  data.set('beta2Accounts/mai/following/linh',{});
  data.get('beta2Posts/first')!.visibility='followers';
  await json(account);
  data.get('beta2Posts/first')!.visibility='public';
  vi.stubEnv('TRIPMATE_LEAD_PHOTO','off');
  await json(feed);
  expect(getFile).not.toHaveBeenCalled();
  expect(cache).not.toHaveBeenCalled();
});

it('keeps work bounded after cancellation until the pending reads finish',async()=>{
  const abort=new AbortController();
  let release!:()=>void;
  const pending=new Promise<{bytes:Buffer}>(resolve=>{release=()=>resolve({bytes:file})});
  const load=vi.fn(()=>pending);
  const request=()=>leadStream({},{load},new AbortController().signal);
  const streams=Array.from({length:7},()=>request()!);
  const disconnected=leadStream({},{load},abort.signal)!;
  abort.abort();
  await expect(new Response(disconnected).text()).resolves.toBe('{}\n');
  await Promise.all(streams.map(s=>s.cancel()));
  expect(request()).toBeUndefined();
  expect(load).toHaveBeenCalledTimes(8);
  release();
  await pending;
  await expect(new Response(request()).arrayBuffer()).resolves.toHaveProperty('byteLength',file.length+('{}'.length+1)+('original '+file.length+'\n').length);
});

it('frames originals and leaves only JSON on oversized, failed and late transfers',async()=>{
  vi.useFakeTimers();
  const signal=new AbortController().signal;
  const text=(load:()=>Promise<{bytes:Buffer}>)=>new Response(leadStream({}, {load},signal)).text();
  await expect(text(async()=>({bytes:Buffer.from('abc')}))).resolves.toBe('{}\noriginal 3\nabc');
  await expect(text(async()=>({bytes:Buffer.alloc(1024*1024+1)}))).resolves.toBe('{}\n');
  await expect(text(async()=>{throw Error('unavailable')})).resolves.toBe('{}\n');
  let release!:()=>void;
  const slow=text(()=>new Promise(resolve=>{release=()=>resolve({bytes:file})}));
  await vi.advanceTimersByTimeAsync(3501);
  await expect(slow).resolves.toBe('{}\n');
  release();
});
