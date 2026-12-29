import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {afterEach,expect,it,vi} from 'vitest';
import {firstAlbumAccept} from '@tripmate/api-contract/social';
import {readFeedPage} from './api';
import {openingFeedPath,settleGuestFeed} from './communityStart';

const session=vi.hoisted(()=>({ready:true,user:null,verified:false,generation:0}));
vi.mock('./session',()=>({useSession:{getState:()=>session}}));
const script=readFileSync(new URL('../../../../scripts/community-start.js',import.meta.url),'utf8');
const page={items:[{id:'public'}],nextCursor:null};

function fixture(){
  const shell=Object.assign(new EventTarget(),{
    hidden:false,querySelector:()=>({href:'https://api.example.test/',dataset:{tripmateGuest:'returning'}}),
  });
  const context={
    window:new EventTarget(),document:shell,
    location:{pathname:'/community',search:'',hash:''},history:{state:{key:''}},
    localStorage:{length:0,getItem:vi.fn<(name:string)=>string|null>(()=>null)},sessionStorage:{length:0},navigator:{onLine:true,connection:{saveData:false}},
    indexedDB:{databases:async():Promise<object[]>=>[]},
    fetch:vi.fn<(url:URL,options:RequestInit)=>Promise<Response>>(async()=>Response.json(page)),
    AbortController,URL,setTimeout,clearTimeout,
  };
  for(const name of ['window','document','location','fetch'] as const)vi.stubGlobal(name,context[name]);
  const run=():Promise<void>=>runInNewContext(script,context);
  return {...context,run};
}
afterEach(()=>{
  window.tripmateGuestFeed?.cancel();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  session.generation=0;
});
const visit=()=>readFeedPage(openingFeedPath,new AbortController().signal);

it('starts before React and transfers one anonymous request to the first reader',async()=>{
  const test=fixture();
  await test.run();
  expect(test.fetch).toHaveBeenCalledOnce();
  const [url,options]=test.fetch.mock.calls[0];
  expect(url.pathname+url.search).toBe(openingFeedPath);
  expect(options).toMatchObject({cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
  expect(options.headers).toEqual({Accept:firstAlbumAccept});
  settleGuestFeed(false);
  await expect(visit()).resolves.toEqual(page);
  expect(window.tripmateGuestFeed).toBeUndefined();
  expect(test.fetch).toHaveBeenCalledOnce();
  await visit();
  expect(test.fetch).toHaveBeenCalledTimes(2);
});

it.each(['network','timeout','denied','server','invalid'])('does not repeat a failed %s request',async failure=>{
  vi.useFakeTimers();
  const test=fixture();
  if(failure==='network')test.fetch.mockRejectedValueOnce(Error('offline'));
  if(failure==='denied')test.fetch.mockResolvedValueOnce(Response.json({}, {status:403}));
  if(failure==='server')test.fetch.mockResolvedValueOnce(Response.json({}, {status:503}));
  if(failure==='invalid')test.fetch.mockResolvedValueOnce(new Response('{'));
  await test.run();
  if(failure==='timeout')vi.advanceTimersByTime(12001);
  await expect(visit()).rejects.toBeInstanceOf(Error);
  expect(test.fetch).toHaveBeenCalledOnce();
});

it.each(['filter','restore','hash','post','hidden','offline','local','session','firebase','blocked','saver'])('makes no early read for %s',async reason=>{
  const test=fixture();
  if(reason==='filter')test.location.search='?feed=following';
  if(reason==='restore')test.history.state.key='back';
  if(reason==='hash')test.location.hash='#anchor';
  if(reason==='post')test.location.pathname='/posts/shared';
  if(reason==='hidden')test.document.hidden=true;
  if(reason==='offline')test.navigator.onLine=false;
  if(reason==='local')test.localStorage.length=1;
  if(reason==='session')test.sessionStorage.length=1;
  if(reason==='firebase')test.indexedDB.databases=async()=>[{name:'firebaseLocalStorageDb'}];
  if(reason==='blocked')test.indexedDB.databases=async()=>{throw Error('blocked')};
  if(reason==='saver')test.navigator.connection.saveData=true;
  await test.run();
  expect(test.fetch).not.toHaveBeenCalled();
});

it('prevents an IndexedDB race from adding a read after the app starts',async()=>{
  const test=fixture();
  const starting=test.run();
  settleGuestFeed(false);
  await Promise.all([starting,visit()]);
  expect(test.fetch).toHaveBeenCalledOnce();
  expect(window.tripmateGuestFeed).toBeUndefined();
});

function returningGuest(rows=0){
  const test=fixture();
  const count=vi.fn(()=>({result:rows}));
  const close=vi.fn();
  const transaction=vi.fn(()=>{
    const tx={objectStore:()=>({count}),oncomplete:()=>{},onabort:()=>{}};
    queueMicrotask(()=>tx.oncomplete());
    return tx;
  });
  const db={close,transaction,version:1,objectStoreNames:['firebaseLocalStorage']};
  const open=vi.fn(()=>{
    const req={result:db,onsuccess:()=>{},onerror:()=>{},onblocked:()=>{}};
    queueMicrotask(()=>req.onsuccess());
    return req;
  });
  const stores=[{name:'firebaseLocalStorageDb',version:1},{name:'firebase-heartbeat-database',version:1}];
  Object.assign(test.indexedDB,{open,databases:async()=>stores});
  return {...test,open,transaction,close,count,stores,db};
}

it('can disable returning guest reads without opening an existing store',async()=>{
  const test=returningGuest();
  test.document.querySelector=()=>({href:'https://api.example.test/',dataset:{tripmateGuest:''}});
  await test.run();
  expect(test.open).not.toHaveBeenCalled();
  expect(test.fetch).not.toHaveBeenCalled();
});

it.each([false,true])('resumes an empty Firebase store without reading session data (preferences %s)',async prefs=>{
  const test=returningGuest();
  if(prefs){
    test.localStorage.length=2;
    test.localStorage.getItem.mockImplementation(key=>key==='tripmate.theme'?'dark':key==='tripmate.language'?'vi':null);
  }
  await test.run();
  expect(test.transaction).toHaveBeenCalledWith('firebaseLocalStorage','readonly');
  expect(test.count).toHaveBeenCalledOnce();
  expect(test.close).toHaveBeenCalledOnce();
  expect(test.fetch.mock.calls[0]?.[1]).toMatchObject({cache:'no-store',credentials:'omit'});
  settleGuestFeed(false);
  await expect(visit()).resolves.toEqual(page);
  expect(test.fetch).toHaveBeenCalledOnce();
});

it.each([
  'account','extra-database','extra-store','upgrade','local-auth','count-error','late-login','late-filter','late-local',
])('leaves the first request to the verified session for %s',async reason=>{
  const test=returningGuest(reason==='account'?1:0);
  if(reason==='extra-database')test.stores.push({name:'drafts',version:1});
  if(reason==='extra-store')test.db.objectStoreNames.push('other');
  if(reason==='upgrade')test.stores[0].version=2;
  if(reason==='local-auth')test.localStorage.length=1;
  test.count.mockImplementationOnce(()=>{
    if(reason==='count-error')throw Error('storage denied');
    if(reason==='late-login')settleGuestFeed(true);
    if(reason==='late-filter')test.location.search='?feed=following';
    if(reason==='late-local')test.localStorage.length=1;
    return {result:reason==='account'?1:0};
  });
  await test.run();
  if(['extra-database','upgrade','local-auth'].includes(reason))expect(test.open).not.toHaveBeenCalled();
  else expect(test.close).toHaveBeenCalledOnce();
  expect(test.fetch).not.toHaveBeenCalled();
  expect(window.tripmateGuestFeed).toBeUndefined();
});

it.each(['login','visibilitychange','pagehide','popstate'])('discards pending data on %s',async event=>{
  const test=fixture();
  await test.run();
  if(event==='login')settleGuestFeed(true);
  else (event==='visibilitychange'?document:window).dispatchEvent(new Event(event));
  expect(test.fetch.mock.calls[0][1].signal?.aborted).toBe(true);
  expect(window.tripmateGuestFeed).toBeUndefined();
});

it('rejects an account change during the handoff',async()=>{
  const test=fixture();
  await test.run();
  const reading=visit();
  session.generation++;
  await expect(reading).rejects.toMatchObject({name:'AbortError'});
  expect(test.fetch).toHaveBeenCalledOnce();
});
