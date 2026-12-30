import {beforeEach,afterEach,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {leadFeedRepresentation} from '@tripmate/api-contract/social';
import {readLeadingPage,previewFiles,takeLeadPhoto,wantsLeadPhoto} from './leadPhoto';

const encode=(text:string)=>new TextEncoder().encode(text);
const bytes=new Uint8Array(readFileSync(new URL('../../../../apps/web/public/assets/catalog/dai-noi.webp',import.meta.url)));
const item={kind:'photo',id:'post1',body:'Hội An\nđón nắng ☀',visibility:'public',mediaIds:['photo1']};
const page={items:[item],nextCursor:null};
const path='/v1/posts/post1/media/photo1';
const header={headers:{'Content-Type':leadFeedRepresentation}};
beforeEach(()=>{
  vi.stubGlobal('document',Object.assign(new EventTarget(),{hidden:false}));
  vi.stubGlobal('window',Object.assign(new EventTarget(),{setTimeout,scrollY:0}));
  vi.stubGlobal('location',{pathname:'/community',search:'',hash:''});
  vi.stubGlobal('navigator',{connection:{saveData:false}});
});
afterEach(()=>{window.dispatchEvent(new Event('pagehide'));vi.unstubAllGlobals()});

it.each(['ok','changed','missing','stalled','aborted','personal'])('opens a verified editorial packet or falls back on %s',async mode=>{
  const picture=new Uint8Array(readFileSync(new URL('../../../../apps/web/public/assets/catalog/ha-long-thumb.webp',import.meta.url)));
  const control=new AbortController();
  const raw=crypto.getRandomValues(new Uint8Array(32));
  const tag=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt']);
  const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:tag},key,picture);
  const data=new Uint8Array(await new Blob([tag,iv,ciphertext]).arrayBuffer());
  if(mode==='changed')data[53]^=1;
  if(mode!=='missing')window.tripmateCover={tag:'test',result:mode==='stalled'?new Promise(()=>{}):Promise.resolve(data.buffer),end:vi.fn()};
  const payload={...page,items:[{...item,editorial:mode!=='personal'}]};
  const frame=new Blob([JSON.stringify(payload)+'\nunlock 32\n',raw]);
  const result=await readLeadingPage(new Response(frame,header),1,control.signal);
  if(mode==='aborted')control.abort();
  const file=await takeLeadPhoto(result.items[0],path,1,new AbortController().signal);
  if(mode==='ok'){
    expect(previewFiles.has(file!)).toBe(true);
    expect(Buffer.from(await file!.arrayBuffer()).equals(picture)).toBe(true);
  }else expect(file).toBeUndefined();
});

it.each(['feed','original'])('delivers JSON before the first %s image, preserving exact bytes across split frames',async kind=>{
  let write!:ReadableStreamDefaultController<Uint8Array>;
  const stream=new ReadableStream<Uint8Array>({start(c){write=c}});
  const controller=new AbortController();
  const json=encode(JSON.stringify(kind==='feed'?page:{openingFeed:page})+'\n');
  for(const byte of json)write.enqueue(Uint8Array.of(byte));
  const response=await readLeadingPage(new Response(stream,header),4,controller.signal);
  const parsed=response.openingFeed??response;
  expect(parsed).toEqual(page);
  const row=parsed.items[0];
  const take=(entry:object,url:string,gen=4)=>takeLeadPhoto(entry,url,gen,controller.signal);
  expect(await take({...row},path)).toBeUndefined();
  expect(await take(row,path,5)).toBeUndefined();
  expect(await take(row,path+'-changed')).toBeUndefined();
  const pending=take(row,path);
  write.enqueue(encode(kind+' '));
  write.enqueue(encode(bytes.length+'\n'));
  write.enqueue(bytes.subarray(0,33));
  write.enqueue(bytes.subarray(33));
  write.close();
  const file=await pending;
  expect(file?.type).toBe('image/webp');
  expect(previewFiles.has(file!)).toBe(kind==='feed');
  expect(Buffer.from(await file!.arrayBuffer()).equals(bytes)).toBe(true);
  expect(await take(row,path)).toBeUndefined();
});

it.each(['','feed 123\nabc','feed 1048577\n','original 20\nabcdefghijklmnopqrst','bad 999\n'])('keeps JSON and falls back on an invalid attachment %j',async suffix=>{
  const {signal}=new AbortController();
  const result=await readLeadingPage(new Response(JSON.stringify(page)+'\n'+suffix,header),2,signal);
  expect(result).toEqual(page);
  expect(await takeLeadPhoto(result.items[0],path,2,signal)).toBeUndefined();
});

it.each(['hide','abort','group','followers','legacy'])('never hands over a bundled image on %s',async reason=>{
  const control=new AbortController();
  const post={...item,...(reason==='group'?{groupId:'g'}:reason==='followers'?{visibility:reason}:{})};
  const frame=new Blob([JSON.stringify({items:[post]})+'\nfeed '+bytes.length+'\n',bytes]);
  const result=await readLeadingPage(reason==='legacy'?Response.json(page):new Response(frame,header),2,control.signal);
  if(reason==='hide')document.dispatchEvent(new Event('visibilitychange'));
  if(reason==='abort')control.abort();
  expect(await takeLeadPhoto(result.items[0],path,2,new AbortController().signal)).toBeUndefined();
});

it.each(['feed','original'])('binds the indexed %s after text to the same item even on a client reorder',async kind=>{
  const {signal}=new AbortController();
  const text={kind:'status',id:'text',mediaIds:[]};
  const other={...item,id:'other',mediaIds:['photo2']};
  const feed={items:[text,item,other]};
  const payload=kind==='feed'?feed:{openingFeed:feed};
  const frame=new Blob([JSON.stringify(payload)+'\n'+kind+'@1 '+bytes.length+'\n',bytes]);
  const result=await readLeadingPage(new Response(frame,header),3,signal);
  const rows=(result.openingFeed??result).items;
  const [first,second,third]=rows;
  rows.unshift(rows.pop());
  expect(await takeLeadPhoto(first,path,3,signal)).toBeUndefined();
  expect(await takeLeadPhoto(third,path,3,signal)).toBeUndefined();
  const file=await takeLeadPhoto(second,path,3,signal);
  expect(previewFiles.has(file!)).toBe(kind==='feed');
  expect(Buffer.from(await file!.arrayBuffer()).equals(bytes)).toBe(true);
});

it.each(['feed','feed@0','original@2','feed@01','feed@-1','original@99'])('rejects a wrong or missing album index %s after text',async prefix=>{
  const {signal}=new AbortController();
  const payload={items:[{kind:'status',id:'text',mediaIds:[]},item,{...item,id:'other'}]};
  const frame=new Blob([JSON.stringify(payload)+'\n'+prefix+' '+bytes.length+'\n',bytes]);
  const result=await readLeadingPage(new Response(frame,header),3,signal);
  expect(result).toEqual(payload);
  for(const row of result.items)expect(await takeLeadPhoto(row,path,3,signal)).toBeUndefined();
});

it('does not send a request for an attachment for pagination, another surface or data saver',()=>{
  const feed='/v1/community?mode=for-you';
  expect(wantsLeadPhoto(feed)).toBe(true);
  expect(wantsLeadPhoto('/v1/account?feed=for-you')).toBe(true);
  expect(wantsLeadPhoto(feed+'&cursor=id')).toBe(false);
  expect(wantsLeadPhoto('/v1/community?mode=following')).toBe(false);
  location.search='?feed=following';
  expect(wantsLeadPhoto(feed)).toBe(false);
  location.search='';
  vi.stubGlobal('navigator',{connection:{saveData:true}});
  expect(wantsLeadPhoto(feed)).toBe(false);
});
