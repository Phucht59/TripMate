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
    hidden:false,querySelector:()=>({href:'https://api.example.test/'}),
  });
  const context={
    window:new EventTarget(),document:shell,
    location:{pathname:'/community',search:'',hash:''},history:{state:{key:''}},
    localStorage:{length:0},sessionStorage:{length:0},navigator:{onLine:true,connection:{saveData:false}},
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
