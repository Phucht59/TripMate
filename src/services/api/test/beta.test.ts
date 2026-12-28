import {describe,it,expect} from 'vitest';
import {betaAction} from '@tripmate/api-contract/social';
import {applyBeta,currentBeta,summarizeBeta} from '../src/beta.ts';

describe('voluntary participant metrics',()=>{
  const day=86_400_000, now=1740000000000;
  const start=currentBeta(undefined,now);
  const joined=applyBeta(start,{action:'join',version:'initial'},now);
  const version=joined.version;
  it('rejects implicit tracking, extra identifiers and ratings for unvisited features',()=>{
    expect(()=>applyBeta(start,{action:'visit',version:'initial',module:'community'},now)).toThrow();
    expect(betaAction.safeParse({action:'visit',version,module:'community',postId:'sensitive'}).success).toBe(false);
    expect(()=>applyBeta(joined,{action:'rate',version,module:'planner',score:10},now)).toThrow();
    expect(()=>applyBeta(joined,{action:'visit',version,module:'settings',step:'save'},now)).toThrow();
    expect(betaAction.safeParse({action:'rate',version,module:'community',score:11}).success).toBe(false);
  });
  it('measures return on day 7, not any later activity, and only after a complete day',()=>{
    const week=applyBeta(joined,{action:'visit',version,module:'community',step:'view'},now+day*7);
    const later=applyBeta(joined,{action:'visit',version,module:'today'},now+day*8);
    const saved=applyBeta(week,{action:'visit',version,module:'community',step:'savePlan'},now+day*7+1);
    const rated=applyBeta(saved,{action:'rate',version,module:'community',score:4},now+day*7+2);
    expect(rated.days).toEqual([0,7]);
    const updated=applyBeta(rated,{action:'rate',version,module:'community',score:9},now+day*7+3);
    expect(updated.ratings).toHaveLength(1);
    const cohort=[updated,updated,updated,updated,week,later,later];
    expect(summarizeBeta(cohort,now+8*day-1)).toMatchObject({mature:0,d7:null});
    const result=summarizeBeta(cohort,now+8*day);
    expect(result).toMatchObject({mature:7,d7:5,viewed:5,saved:4,planned:4,savedThenPlanned:4});
    expect(result.ratings[0]).toMatchObject({average:null,count:4});
    expect(summarizeBeta([...cohort,rated],now+8*day).ratings[0]).toMatchObject({count:5,average:8});
    expect(summarizeBeta(cohort,now+30*day).participants).toBe(0);
  });
  it('revocation clears data and invalidates all earlier events including a stale join',()=>{
    const left=applyBeta(joined,{action:'leave',version},now+day);
    expect(left).toEqual({...start,version:left.version});
    expect(()=>applyBeta(left,{action:'visit',version,module:'community'},now+day)).toThrow();
    expect(()=>applyBeta(left,{action:'join',version:'initial'},now+day)).toThrow();
    expect(currentBeta(joined,now+30*day).joined).toBeUndefined();
  });
});
