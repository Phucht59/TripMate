import {it,expect,vi} from 'vitest';
import {MemoryRouter} from 'react-router-dom';
import {renderToStaticMarkup} from 'react-dom/server';
import {adjustDelay,delayedDay} from '@tripmate/api-contract/journey';

import {dayAdvice,delayNotice} from './itineraryAdvice';
import {delayIdeas,transferMinutes,type DelayPlan} from './delayIdeas';
import {DayAssistant,DepartureAlert} from './SmartPlanner';
import type {Stop} from '../journey';

const locale=vi.hoisted(()=>({language:'vi'}));
vi.mock('@/lib/language',()=>({useLanguage:(select:(state:typeof locale)=>unknown)=>select(locale)}));
const zone='Asia/Singapore',now=Date.parse('2027-02-02T08:00:00+08:00');
function visit(id:string,time:string,minutes=60,extra:Partial<Stop>={}):Stop{
  return {id,placeId:id,title:id,date:'2027-02-02',time,visit:{minutes},...extra};
}
const day=[visit('lake','09:00',120),visit('park','13:00',90),visit('hill','16:30',120)];
const roads=new Map([['park',901],['hill',600]]);

it('uses minutes rounded up per leg and suggests a 45-minute meal without changing the plan',()=>{
  const initial=structuredClone(day);
  const result=dayAdvice(day,zone,now,roads);
  expect(result.review.drive).toBe(26);
  expect(result.slots[0]).toMatchObject({kind:'lunch',from:719,minutes:45,after:'lake',before:'park',travel:16});
  expect(result.slots[1]).toMatchObject({kind:'rest',minutes:15,after:'park'});
  expect(day).toEqual(initial);
});
it('omits unknown legs unless a person supplied an allowance, and preserves measured durations',()=>{
  const unknown=dayAdvice(day,zone,now,new Map());
  expect(unknown.review.unknown).toBe(2);
  expect(unknown.slots).toEqual([]);
  expect(unknown.packed).toEqual([]);
  const filled=dayAdvice(day,zone,now,new Map([['park',901]]),30);
  expect(filled.manual).toBe(1);
  expect(filled.slots.map(slot=>slot.travel)).toEqual([16,30]);
  expect(dayAdvice(day,zone,now,new Map(),-1).slots).toEqual([]);
});
it('avoids repeating named lunches, avoids elapsed gaps and handles dates on another device clock',()=>{
  for(const title of ['Ăn trưa','Lunch by the lake']){
    const result=dayAdvice(day.map(r=>r.id==='park'?{...r,title}:r),zone,now,roads);
    expect(result.slots.some(s=>s.kind==='lunch')).toBe(false);
  }
  const after=Date.parse('2027-02-02T12:35:00+08:00');
  expect(dayAdvice(day,zone,after,roads).slots.some(s=>s.kind==='lunch')).toBe(false);
  expect(dayAdvice(day,zone,after+86400000,roads).finished).toBe(true);
});
it('avoids manufacturing spare time after an overlap or a skipped local time',()=>{
  const overlapping=[visit('a','10:00',190),visit('b','10:30',20),visit('c','13:00',120)];
  const result=dayAdvice(overlapping,zone,now,new Map(),5);
  expect(result.overlap?.item.id).toBe('b');
  expect(result.slots).toEqual([]);
  expect(result.packed).toContain('lunch');
  const dst=day.map((s,i)=>({...s,date:'2027-03-14',time:i?s.time:'02:30'}));
  expect(dayAdvice(dst,'America/New_York',now,roads)).toMatchObject({clockProblem:true,slots:[]});
});
it('supports undated trips, no drive at the same point and closed attractions',()=>{
  const result=dayAdvice(day.map((row,i)=>({...row,placeId:'central',dayIndex:1,date:null,
    visit:i===2?{minutes:90,windows:[]}:row.visit})),zone,now,new Map());
  expect(result.review.certain[0].item.id).toBe('hill');
  expect(result.slots[0]).toMatchObject({kind:'lunch',travel:0});
});
it('warns about all-day closures before a time is chosen, including after the last timed stop',()=>{
  const closed=visit('museum','09:00',60,{time:null,visit:{minutes:60,windows:[]}});
  const evening=now+11*3600000;
  for(const rows of [[closed],[day[0],closed]]){
    expect(dayAdvice(rows,zone,evening,roads).finished).toBe(false);
    expect(dayAdvice(rows,zone,evening+86400000,roads).finished).toBe(true);
    const markup=renderToStaticMarkup(<DayAssistant rows={rows} zone={zone} now={evening} roads={roads}
      busy={false} add={()=>{}} edit={()=>{}}/>);
    expect(markup).toContain('đóng cả ngày');
  }
});
const anchor=visit('coffee','09:00',60);
const optional=visit('bookshop','10:00',45);
const booked=visit('train','11:15',30,{timeLocked:true});
const plan:DelayPlan={rows:[anchor,optional,booked],first:anchor.id,now,zone,
  strategy:'absorb',minutes:'45',travel:'5',endDate:'2027-02-03'};

it('recalculates every suggestion through the same delay contract as the server',()=>{
  const choices=delayIdeas(plan);
  expect(choices[0].change).toEqual({kind:'shorten',id:'coffee',minutes:30});
  expect(choices[1].change).toEqual({kind:'later',id:'bookshop'});
  for(const {change} of choices){
    const updated=adjustDelay(plan.rows,anchor.id,change,zone,now,plan.endDate);
    const rows=updated.rows!;
    const result=delayedDay(rows,zone,{first:updated.first!,minutes:45,travel:transferMinutes(rows,'5'),
      strategy:plan.strategy,adjustment:change},now);
    expect(result).toHaveProperty('times');
    if('times' in result)expect(result.times.at(-1)).toBe(booked.time);
  }
  expect(plan.rows.map(row=>row.time)).toEqual(['09:00','10:00','11:15']);
});
it('protects priorities, tickets, expired appointments, backups and final days',()=>{
  expect(delayIdeas({...plan,rows:[{...anchor,priority:true},{...optional,priority:true},booked]})).toEqual([]);
  const ticket={...optional,visit:{minutes:45,windows:[{open:'10:00',close:'10:45'}]}};
  expect(delayIdeas({...plan,rows:[anchor,ticket,booked]})).toEqual([]);
  expect(delayIdeas({...plan,now:now+8*3600000})).toEqual([]);
  expect(delayIdeas({...plan,endDate:anchor.date}).some(c=>c.change.kind==='later')).toBe(false);
  expect(delayIdeas({...plan,rows:[anchor,{...optional,alternativeId:'cafe'},booked]})
    .some(c=>c.change.kind==='later'||c.change.kind==='skip')).toBe(false);
});
it('does not suggest changes for a feasible day or missing/invalid estimates',()=>{
  for(const opts of [{minutes:'10'},{travel:''},{travel:'1.23'},{minutes:'721'},{first:'none'}])
    expect(delayIdeas({...plan,...opts})).toEqual([]);
});
it('identifies fixed times before offering to move an appointment',()=>{
  expect(delayNotice(plan.rows,anchor,zone,now,'105')).toMatchObject({delay:45,booked});
  expect(delayNotice(plan.rows,booked,zone,now,'200')).toMatchObject({delay:5,issue:'fixed'});
  for(const raw of ['60','1.5','-2','','721'])expect(delayNotice(plan.rows,anchor,zone,now,raw)).toBeUndefined();
});
it('localizes advice and only offers delay preview links to editors',()=>{
  const content=(editable:boolean)=>renderToStaticMarkup(<MemoryRouter>
    <DayAssistant rows={day} zone={zone} now={now} roads={roads} busy={false} add={()=>{}} edit={()=>{}}/>
    <DepartureAlert rows={plan.rows} stop={anchor} zone={zone} now={now} lead="105" planner="/trips/example/planner" editable={editable}/>
  </MemoryRouter>);
  const vi=content(false);
  expect(vi).toContain('Ăn trưa');
  expect(vi).toContain('11:15');
  expect(vi).not.toContain('delay=');
  locale.language='en';
  try{
    const en=content(true);
    expect(en).toContain('Lunch');
    expect(en).toContain('delay=45&amp;delayFrom=coffee');
  }finally{locale.language='vi'}
});
