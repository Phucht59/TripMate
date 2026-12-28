import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {allowClockChoice,validateWallTimes,type PlanStop} from '../src/trip-write.ts';
import {checkLocks} from '../src/trips.ts';

const zone='America/New_York';
const stop:PlanStop={id:'clockstop',placeId:null,title:'Gặp ở ga',date:'2026-11-01',time:'01:30'};
const first=Date.parse('2026-11-01T05:30Z'), second=Date.parse('2026-11-01T06:30Z');
beforeEach(()=>{
  vi.stubEnv('GCLOUD_PROJECT','demo-tripmate-foundation');
  vi.stubEnv('FIREBASE_AUTH_EMULATOR_HOST','127.0.0.1:19829');
  vi.stubEnv('FIRESTORE_EMULATOR_HOST','127.0.0.1:19830');
  vi.stubEnv('VITE_TRIPMATE_COMPANION','on');
  vi.stubEnv('TRIPMATE_ENV','test');
  vi.stubEnv('VERCEL','');
  vi.stubEnv('TRIPMATE_LOCAL_CLOCK','on');
});
afterEach(()=>{vi.unstubAllEnvs();});

it('requires explicit resolution only for new or changed ambiguous wall times in the trial',()=>{
  expect(allowClockChoice()).toBe(true);
  expect(()=>validateWallTimes(zone,[stop])).toThrow('clock-choice');
  expect(()=>validateWallTimes(zone,[{...stop,title:'Hẹn ở ga'}],[stop])).not.toThrow();
  for(const occurrence of [first,second])expect(()=>validateWallTimes(zone,[{...stop,occurrence}])).not.toThrow();
  expect(()=>validateWallTimes(zone,[{...stop,occurrence:second+1}])).toThrow('clock-choice');
  expect(()=>validateWallTimes(zone,[{...stop,occurrence:second,date:'2027-11-07'}],[stop])).toThrow('clock-choice');
  expect(()=>validateWallTimes(zone,[{...stop,date:'2026-03-08',time:'02:30',occurrence:first}])).toThrow('clock-gap');
});
it('cannot shift a locked stop into a different occurrence without unlocking',()=>{
  const locked={...stop,occurrence:first,timeLocked:true as const};
  expect(()=>checkLocks([locked],[{...locked,occurrence:second}],false)).toThrow('stop-time-locked');
  expect(()=>checkLocks([locked],[{...locked,title:'Cổng ga'}],false)).not.toThrow();
});
it.each([['VITE_TRIPMATE_COMPANION','off'],['TRIPMATE_ENV','production'],['VERCEL','1'],
  ['GCLOUD_PROJECT','demo-other'],['FIRESTORE_EMULATOR_HOST',''],['FIREBASE_AUTH_EMULATOR_HOST','']])(
  'retains legacy rules outside the trial when %s changes',(name,value)=>{
    vi.stubEnv(name,value);
    expect(allowClockChoice()).toBe(false);
    expect(()=>validateWallTimes(zone,[stop])).not.toThrow();
    expect(()=>validateWallTimes(zone,[{...stop,date:'2026-03-08',time:'02:30'}])).toThrow('clock-gap');
  });
