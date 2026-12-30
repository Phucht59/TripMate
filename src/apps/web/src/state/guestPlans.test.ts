import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {dayPlan,initialOuting} from '../features/dayPlan';
import {clearGuestPlans,readGuestPlan,rememberGuestPlan} from './guestPlans';

const source='8201415852215-f7b0890167a86a5a2f038fe8dc0fd9f4';
const picks={order:['vn-doi-cat-do','vn-suoi-tien']};
const key='tm:guest-plans:1';
let data:Map<string,string>;
beforeEach(()=>{
  data=new Map();
  vi.stubGlobal('sessionStorage',{
    getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>data.set(k,v),removeItem:(k:string)=>data.delete(k),
  });
  clearGuestPlans();
});
afterEach(()=>{
  clearGuestPlans();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('anonymous route drafts',()=>{
  it('reopens the selected route without storing labels, text or dates',async()=>{
    rememberGuestPlan(source,picks);
    expect(JSON.parse(data.get(key)!)[0]).toEqual({source,order:picks.order,until:expect.any(Number)});
    vi.resetModules();
    const fresh=await import('./guestPlans');
    expect(fresh.readGuestPlan(source)?.order).toEqual(picks.order);
    expect(fresh.readGuestPlan('outing')).toBeUndefined();
    fresh.clearGuestPlans();
    expect(fresh.readGuestPlan(source)).toBeUndefined();
  });
  it('preserves public stop order, including on blocked storage, and clears only the selected source',()=>{
    vi.stubGlobal('sessionStorage',undefined);
    rememberGuestPlan(source,picks);
    rememberGuestPlan('outing',{order:['vn-banh-can-tang-bat-ho','da-lat'],extra:'dalat'});
    const draft=initialOuting(readGuestPlan('outing'));
    expect(dayPlan(draft.city,draft.ids)?.stops.map(s=>[s[1],s[4]])).toEqual([['08:00','vn-banh-can-tang-bat-ho'],['09:15','da-lat']]);
    rememberGuestPlan('outing');
    expect(initialOuting(readGuestPlan('outing')).edited).toBe(false);
    expect(readGuestPlan(source)?.order).toEqual(picks.order);
  });
  it('ignores malformed input, duplicate ids and unknown or unrelated locations',()=>{
    data.set(key,'{');
    expect(readGuestPlan(source)).toBeUndefined();
    expect(data.has(key)).toBe(false);
    for(const bad of [['x','x'],['x/y'],[''],Array.from({length:13},(_,n)=>String(n))]){
      rememberGuestPlan(source,{order:bad});
      expect(readGuestPlan(source)).toBeUndefined();
    }
    expect(initialOuting({...picks,extra:'dalat'}).edited).toBe(false);
    expect(initialOuting({order:['da-lat'],extra:'invalid'}).edited).toBe(false);
  });
  it('limits old drafts, expires on idle, and wipes in-memory entries on account change',()=>{
    vi.useFakeTimers();
    for(let n=0;n<10;n++)rememberGuestPlan('post-'+n,picks);
    expect(JSON.parse(data.get(key)!)).toHaveLength(6);
    expect(readGuestPlan('post-0')).toBeUndefined();
    vi.advanceTimersByTime(30*60_000);
    expect(readGuestPlan('post-9')).toBeUndefined();
    expect(data.has(key)).toBe(false);
    rememberGuestPlan(source,picks);
    clearGuestPlans();
    expect(readGuestPlan(source)).toBeUndefined();
  });
});
