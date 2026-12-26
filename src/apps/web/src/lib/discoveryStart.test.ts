import {afterEach,expect,it,vi} from 'vitest';
import {discoveryVisitId,takeDiscoveryStart} from './discoveryStart';

afterEach(()=>vi.unstubAllGlobals());
const path='/v1/discovery?round=0&limit=12&session=visit_default_v2_0';
function initial(){
  const entry={visit:'visit',path,result:Promise.resolve(new Response('{}')),
    release:vi.fn(()=>{delete window.tripmateOpening}),cancel:vi.fn()};
  vi.stubGlobal('window',{tripmateOpening:entry});
  vi.stubGlobal('location',{pathname:'/explore'});
  vi.stubGlobal('document',{hidden:false});
  return entry;
}

it('hands the matching guest page off once, including cancellation and session seed',()=>{
  const entry=initial();
  expect(discoveryVisitId()).toBe('visit');
  const task=new AbortController();
  expect(takeDiscoveryStart(path,true,task.signal)).toBe(entry.result);
  expect(entry.release).toHaveBeenCalledTimes(1);
  expect(takeDiscoveryStart(path,true,task.signal)).toBeUndefined();
  task.abort();
  expect(entry.cancel).toHaveBeenCalledTimes(1);
});

it.each(['account','query','hidden','navigation'])('drops a speculative response after %s changes',change=>{
  const entry=initial();
  if(change==='hidden')vi.stubGlobal('document',{hidden:true});
  if(change==='navigation')vi.stubGlobal('location',{pathname:'/community'});
  const request=change==='query'?path+'&topic=food':path;
  expect(takeDiscoveryStart(request,change!=='account',new AbortController().signal)).toBeUndefined();
  expect(entry.cancel).toHaveBeenCalledTimes(1);
  expect(entry.release).not.toHaveBeenCalled();
});
