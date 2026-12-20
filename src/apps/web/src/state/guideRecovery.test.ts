import { afterEach, expect, it, vi } from 'vitest';
import { blankGuide } from '@/lib/guideDraft';
import { restoreGuide, saveGuide, savePublications, restorePublications, publicationExpiry } from './guideRecovery';

function storage() {
  let raw: string | null = null;
  const tab = {getItem:()=>raw, setItem:(_key:string,v:string)=>{ raw=v; },removeItem:()=>{ raw=null; }};
  vi.stubGlobal('sessionStorage',tab);
  return tab;
}
afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers();});

it('retains an interrupted intent only for the owner within a day',()=>{
  storage();
  vi.useFakeTimers();
  const draft=blankGuide();
  expect(saveGuide('one',draft,true)).toBe(true);
  expect(restoreGuide('one')).toMatchObject({guideDraft:draft,guideUncertain:true});
  vi.advanceTimersByTime(86400000);
  expect(restoreGuide('one')).toEqual({});
  saveGuide('one',draft,false);
  expect(restoreGuide('two')).toEqual({});
  expect(restoreGuide('one')).toEqual({});
});

it('drops invalid, logged out and obsolete drafts when storage fills',()=>{
  const tab=storage();
  const draft=blankGuide();
  saveGuide('one',draft,false);
  restoreGuide(null);
  expect(tab.getItem()).toBeNull();
  saveGuide('one',{...draft,days:[]},false);
  expect(restoreGuide('one')).toEqual({});
  saveGuide('one',draft,false);
  tab.setItem=()=>{ throw new Error('quota'); };
  expect(saveGuide('one',{...draft,title:'more'},false)).toBe(false);
  expect(tab.getItem()).toBeNull();
});

it('keeps only publication fields for this tab owner, expiring each trip separately',()=>{
  const tab=storage();
  vi.useFakeTimers();
  const first={summary:'first',tips:'two',visibility:'members' as const,travelMonth:'',revision:3,
    expires:publicationExpiry(),operationId:'01234567890123456789',note:'PRIVATE',itinerary:['PRIVATE']};
  vi.advanceTimersByTime(1000);
  const second={...first,summary:'other',expires:publicationExpiry()};
  expect(savePublications('one',new Map([['a',first],['b',second]]))).toBe(true);
  expect(tab.getItem()).not.toContain('PRIVATE');
  expect(restorePublications('one').get('a')?.operationId).toBe(first.operationId);
  vi.advanceTimersByTime(86400000-1000);
  const remaining=restorePublications('one');
  expect(remaining.has('a')).toBe(false);
  expect(remaining.get('b')?.summary).toBe('other');
  expect(restorePublications('two').size).toBe(0);
  expect(tab.getItem()).toBeNull();
  savePublications('one',remaining);
  expect(restorePublications(null).size).toBe(0);
  expect(tab.getItem()).toBeNull();
  savePublications('one',remaining);
  tab.setItem=()=>{ throw new Error('quota'); };
  expect(savePublications('one',remaining)).toBe(false);
  expect(tab.getItem()).toBeNull();
});
