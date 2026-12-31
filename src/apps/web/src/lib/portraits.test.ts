import {afterEach,expect,it,vi} from 'vitest';

const {subscribe,api}=vi.hoisted(()=>({subscribe:vi.fn(),api:vi.fn()}));
vi.mock('./api',()=>({api}));
vi.mock('./session',()=>({useSession:{subscribe:vi.fn()}}));
vi.mock('react',()=>({
  useCallback:(fn:unknown)=>fn,
  useSyncExternalStore:(listener:unknown,snapshot:()=>unknown)=>{subscribe(listener);return snapshot()},
}));
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();vi.resetModules();vi.clearAllMocks()});

it('hands off inbox portraits once and rejects delayed offers after a block or tab change',async()=>{
  vi.useFakeTimers();
  vi.stubGlobal('window',Object.assign(new EventTarget(),{setTimeout}));
  vi.stubGlobal('document',Object.assign(new EventTarget(),{hidden:false}));
  const {offerPortraits,usePortrait,refreshPortraits}=await import('./portraits');
  const batch={items:[{handle:'mai',avatar:'picture'},{handle:'dung',avatar:null}]};
  const stale=offerPortraits();
  offerPortraits()(batch);
  expect(usePortrait('mai')).toBe('data:image/webp;base64,picture');
  const unsubscribe=subscribe.mock.calls.at(-1)![0](vi.fn());
  await vi.advanceTimersByTimeAsync(55);
  expect(api).not.toHaveBeenCalled();
  unsubscribe();
  refreshPortraits();
  stale(batch);
  expect(usePortrait('mai')).toBeUndefined();
  const prior=offerPortraits();
  document.dispatchEvent(new Event('visibilitychange'));
  prior(batch);
  expect(usePortrait('mai')).toBeUndefined();
  offerPortraits()(batch);
  await vi.advanceTimersByTimeAsync(3001);
  expect(usePortrait('mai')).toBeUndefined();
});

it('shares an in-flight portrait across remounts but discards it after a block or session refresh',async()=>{
  vi.useFakeTimers();
  const timer=Object.assign(new EventTarget(),{setTimeout});
  const doc=Object.assign(new EventTarget(),{hidden:false});
  vi.stubGlobal('window',timer);
  vi.stubGlobal('document',doc);
  const {usePortrait,refreshPortraits}=await import('./portraits');
  function deferred(){
    let resolve!:(value:unknown)=>void;
    const promise=new Promise<unknown>(done=>{resolve=done});
    return {resolve,promise};
  }
  const delayed=deferred(),recent=deferred();
  api.mockReturnValueOnce(delayed.promise).mockReturnValueOnce(recent.promise);
  function useSubscription(){
    usePortrait('linh');
    return subscribe.mock.calls.at(-1)![0](vi.fn());
  }
  const unmount=useSubscription();
  await vi.advanceTimersByTimeAsync(50);
  unmount();
  const next=useSubscription();
  await vi.advanceTimersByTimeAsync(50);
  expect(api).toHaveBeenCalledTimes(1);
  refreshPortraits();
  await vi.advanceTimersByTimeAsync(50);
  expect(api).toHaveBeenCalledTimes(2);
  delayed.resolve({items:[{handle:'linh',avatar:'old'}]});
  await vi.advanceTimersByTimeAsync(1);
  expect(usePortrait('linh')).toBeUndefined();
  recent.resolve({items:[{handle:'linh',avatar:'new'}]});
  await vi.advanceTimersByTimeAsync(1);
  expect(usePortrait('linh')).toBe('data:image/webp;base64,new');
  refreshPortraits();
  doc.hidden=true;
  doc.dispatchEvent(new Event('visibilitychange'));
  await vi.advanceTimersByTimeAsync(50);
  expect(api).toHaveBeenCalledTimes(2);
  next();
});
