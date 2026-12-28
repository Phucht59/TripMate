import {afterEach,expect,it,vi} from 'vitest';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import type {DocumentData} from 'firebase-admin/firestore';
import {leadFeedRepresentation,feedPhotoRepresentation} from '@tripmate/api-contract/social';
import {createAuthority} from '../index.ts';
import {leadStream} from '../src/lead-photo.ts';

afterEach(()=>{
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

function fixture(){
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
    return new Response(file,{headers:{'content-type':'image/webp'}});
  });
  vi.stubGlobal('fetch',getFile);
  const data=new Map<string,DocumentData>([
    ['members/linh',{enabled:true}],['members/mai',{enabled:true}],
    ['beta2Accounts/mai',{handle:'mai',displayName:'Mai',tastes:[]}],
    ['beta2Accounts/linh',{handle:'linh',displayName:'Linh',tastes:[]}],
    ['beta2Posts/first',{uid:'linh',visibility:'public',kind:'photo',body:'Mùa hè\nở Hạ Long',createdAt:1,
      mediaIds:['image'],placeIds:[]}],
    [mediaPath,{bytes:file.length,sha256:createHash('sha256').update(file).digest('hex'),postId:'first'}],
  ]);
  const reads:string[]=[];
  const doc=(path:string)=>({path,id:path.split('/').at(-1)!,collection:(name:string)=>collection(path+'/'+name),
    get:async()=>snapshot(path)});
  function snapshot(path:string){
    const row=structuredClone(data.get(path));
    return {id:doc(path).id,ref:doc(path),exists:!!row,data:()=>row,get:(key:string)=>row?.[key]};
  }
  function collection(path:string){
    return {doc:(name:string)=>doc(path+'/'+name),where(){return this},limit(){return this},orderBy(){return this},
      startAfter(){return this},select(){return this},async get(){
        const docs=[...data.keys()].filter(k=>k.slice(0,k.lastIndexOf('/'))===path).map(snapshot);
        return {docs,size:docs.length};
      }};
  }
  const db={doc,collection,async getAll(...refs:{path:string}[]){
    reads.push(...refs.map(r=>r.path));
    return refs.map(r=>snapshot(r.path));
  }};
  const admin=()=>({auth:{verifyIdToken:async()=>({uid:'mai',email_verified:true,firebase:{sign_in_provider:'password'}})},db});
  const app=createAuthority({publicBrowsing:true,admin:admin as unknown as NonNullable<Parameters<typeof createAuthority>[0]>['admin']});
  return {app,data,reads,getFile,release};
}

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

it('returns normal JSON for filters, cursor, disabled, non-public, and nonspecific Accept',async()=>{
  const {app,data,getFile}=fixture();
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
