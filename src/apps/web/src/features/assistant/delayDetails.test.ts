import {expect,it} from 'vitest';
import {adjustDelay,delayedDay} from '@tripmate/api-contract/journey';
import type {Stop} from '../journey';
import {delayDetails,transferMinutes} from './delayIdeas';

const now=Date.parse('2026-12-28T16:05:00+07:00');
const zone='Asia/Ho_Chi_Minh',day='2027-01-02',end='2027-01-03';
const lake:Stop={id:'lake',placeId:'da-lat',title:'Hồ Xuân Hương',date:day,time:'08:00',visit:{minutes:60}};
const coffee:Stop={id:'coffee',placeId:'vn-ca-phe-tung',title:'Cà phê Tùng',date:day,time:'09:15',visit:{minutes:60}};
const fixed:Stop={...coffee,timeLocked:true};
function run(rows:Stop[],strategy:'absorb'|'shift'='absorb',travel='5',at=now,location=zone){
  const input={first:rows[0].id,minutes:45,travel:transferMinutes(rows,travel),strategy};
  const result=delayedDay(rows,location,input,at);
  return {input,result,detail:delayDetails(rows,location,at,end,input,result)};
}

it.each(['absorb','shift'] as const)('shows the actual allowance and buffer for %s',strategy=>{
  const {result,detail}=run([lake,coffee],strategy);
  const arrival=strategy==='absorb'?'09:50':'10:00';
  expect(result).toMatchObject({times:['08:45',arrival]});
  expect(detail).toMatchObject({kind:'leg',next:coffee,travel:5,arrival,buffer:strategy==='absorb'?0:10});
});

it.each(['absorb','shift'] as const)('keeps the locked appointment and rechecks a possible shorter visit for %s',strategy=>{
  const original=[lake,fixed],rows=structuredClone(original);
  const {result,input,detail}=run(rows,strategy);
  expect(result).toEqual({issue:'locked',index:1});
  expect(detail).toMatchObject({kind:'locked',shortage:35,limit:25,at:'08:45',travel:5,
    choice:{kind:'shorten',id:lake.id,minutes:25}});
  if(detail?.kind!=='locked' || !detail.choice)throw Error('Missing choice');
  const adjusted=adjustDelay(rows,lake.id,detail.choice,zone,now,end);
  expect(delayedDay(adjusted.rows!,zone,{...input,adjustment:detail.choice},now))
    .toEqual({times:['08:45','09:15'],changed:[0]});
  expect(rows).toEqual(original);
});

it('uses the recalculated prefix, same-place transfers and actual windows rather than fixed examples',()=>{
  const windowed={...lake,visit:{minutes:60,windows:[{open:'08:55',close:'11:30'}]}};
  expect(run([windowed,fixed]).detail).toMatchObject({at:'08:55',shortage:45,limit:15});
  expect(run([lake,{...fixed,placeId:lake.placeId}]).detail).toMatchObject({travel:0,shortage:30,limit:30});
  const train:Stop={...fixed,id:'train',time:'10:30',placeId:'station'};
  expect(run([lake,coffee,train]).detail).toMatchObject({from:coffee,at:'09:50',shortage:25,limit:35});
  expect(run([lake,coffee,train],'shift').detail).toMatchObject({from:coffee,at:'10:00',shortage:35,limit:25});
});

it('offers no automatic fix for protected, started or infeasible stays',()=>{
  const check=(rows:Stop[],at=now)=>{
    const {detail}=run(rows,'absorb','5',at);
    expect(detail?.kind).toBe('locked');
    if(detail?.kind==='locked')expect(detail.choice).toBeUndefined();
  };
  check([{...lake,priority:true},fixed]);
  check([lake,fixed],Date.parse(day+'T08:01:00+07:00'));
  check([lake,{...fixed,time:'08:45'}]);
  check([lake,fixed,{...fixed,id:'train',time:'10:15',placeId:'station'}]);
  expect(run([{...lake,timeLocked:true},coffee]).detail).toBeUndefined();
  const ticket={...coffee,visit:{minutes:60,windows:[{open:'09:15',close:'10:15'}]}};
  expect(run([lake,ticket]).detail).toMatchObject({kind:'locked',to:ticket,limit:25});
});

it('does not invent elapsed minutes over a clock change',()=>{
  const date='2027-11-07';
  const stay={...lake,time:'00:00',date,visit:{minutes:5}};
  const appointment={...fixed,time:'02:00',date};
  expect(run([stay,appointment],'absorb','75',now,'America/New_York').detail).toBeUndefined();
});
