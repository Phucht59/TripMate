import {describe, expect, it} from 'vitest';
import {arrival, motion} from './motion';

const page=(url:string)=>new URL(url,'https://example.test');
const cue=(from:string,to:string,action='PUSH')=>arrival(page(from),page(to),action);

describe('TripMate motion',()=>{
  it('keeps press, feedback, navigation and surface expansion in order',()=>{
    const times=[motion.pressMs,motion.fastMs,motion.standardMs,motion.sheetMs,motion.expandMs];
    expect(times).toEqual([...times].sort((a,b)=>a-b));
    expect(motion.expandMs).toBeLessThan(400);
  });
  it.each([
    ['/community','/profile','PUSH','tab'],
    ['/profile','/profile?view=text','REPLACE','profile'],
    ['/u/lan?view=photos','/u/lan?tab=guides','REPLACE','profile'],
    ['/community','/community?feed=following','REPLACE','feed'],
    ['/inbox','/inbox/7','PUSH','thread'],
    ['/inbox/7','/inbox','POP','rooms'],
    ['/trips/7/planner','/trips/7/members','PUSH','workspace'],
    ['/trips/7/planner','/trips/7/expenses','REPLACE','workspace'],
    ['/trips/7/planner','/trips/8/planner','PUSH','forward'],
    ['/settings/privacy','/settings','POP','back'],
    ['/saved','/saved/3','PUSH','saved'],
  ])('targets just the changed area for %s → %s', (from,to,action,expected)=>{
    expect(cue(from,to,action)).toBe(expected);
  });
  it.each([
    ['/','/community'], ['/profile','/profile'], ['/explore?q=H','/explore?q=Ha'],
    ['/community','/community?create=story'], ['/posts/7','/community'],
    ['/profile?view=text','/posts/7'], ['/trips/7/planner','/trips/7/planner?stop=1'],
    ['/inbox/7','/inbox/7?q=me'], ['/places/7','/places/7?photo=2'],
  ])('does not animate redirects, overlays or editing %s → %s',(from,to)=>{
    expect(cue(from,to)).toBeNull();
  });
  it('skips silently replaced pages',()=>{
    expect(cue('/auth','/profile','REPLACE')).toBeNull();
  });
});
