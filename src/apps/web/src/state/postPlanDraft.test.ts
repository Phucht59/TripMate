import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {forgetPlan,readPlan,resetPlans,savePlan} from './postPlanDraft';
import type {TripDraft} from './workspace';

const plan:TripDraft={
  selection:['vn-ca-phe-tung','da-lat'],choice:'',includeFirst:true,undated:true,
  start:'',end:'',timezone:'Asia/Ho_Chi_Minh',duration:2,planning:true,
  moves:{'vn-ca-phe-tung':2,'da-lat':2},mergeDays:{},inviteAfter:true,
};
const read=()=>readPlan('A','post1','revision1',plan.selection);
let value:string|null;
beforeEach(()=>{
  value=null;
  vi.useFakeTimers();
  vi.stubGlobal('sessionStorage',{
    getItem:()=>value,
    setItem:(_:string,next:string)=>{value=next},
    removeItem:()=>{value=null},
  });
  expect(savePlan('A','post1','revision1',plan)).toBe(true);
});
afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers()});

it('restores only the correct actor, post, source revision and allowed stops',()=>{
  expect(read()).toEqual(plan);
  expect(readPlan('A','post2','revision1',plan.selection)).toBeUndefined();
  expect(readPlan('B','post1','revision1',plan.selection)).toBeUndefined();
  expect(readPlan('A','post1','revision2',plan.selection)).toBeUndefined();
  expect(readPlan('A','post1','revision1',['da-lat'])).toBeUndefined();
});
it('clears just the created or discarded draft, then expires the other one after 24 hours',()=>{
  savePlan('A','post2','revision1',plan);
  forgetPlan('A','post2');
  expect(read()).toEqual(plan);
  vi.advanceTimersByTime(86400000);
  resetPlans('A');
  expect(read()).toBeUndefined();
  expect(value).toBeNull();
});
it.each([null,'B'])('does not restore after a session switch to %s',actor=>{
  resetPlans(actor);
  expect(value).toBeNull();
  expect(read()).toBeUndefined();
});
it('rejects malformed, duplicate and unavailable storage without reviving stale drafts',()=>{
  value='{';
  expect(read()).toBeUndefined();
  savePlan('A','post1','revision1',{...plan,selection:['da-lat','da-lat']});
  expect(read()).toBeUndefined();
  vi.stubGlobal('sessionStorage',undefined);
  expect(savePlan('A','post1','revision1',plan)).toBe(false);
  expect(read()).toBeUndefined();
});
