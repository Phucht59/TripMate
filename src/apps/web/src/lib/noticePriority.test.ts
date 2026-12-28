import {expect,it} from 'vitest';
import {orderNotices,quietNow} from './noticePriority';

type Entry=Parameters<typeof orderNotices>[0][number];
const now=new Date('2026-05-29T02:00:00Z');
const date='2026-05-29';

it('respects recipient-local quiet windows including across midnight',()=>{
  const at=(h:number,m=0)=>new Date(2026,0,1,h,m);
  expect([at(21,29),at(21,30),at(0),at(8,29),at(8,30)].map(t=>quietNow(t,'21:30','08:30')))
    .toEqual([false,true,true,true,false]);
  expect(quietNow(at(12),'12:00','12:30')).toBe(true);
  expect(quietNow(at(8),'09:00','09:00')).toBe(true);
});

it('does not prioritize stale tasks on wake and keeps history and schedule changes accessible',()=>{
  const rows=[task('expired','2026-05-28'),task('today',date),event('new')];
  const select=(quiet:boolean,history=false)=>orderNotices(rows,now,'09:00',{quiet,history});
  expect(select(true).map(r=>r.item.id)).toEqual(['new']);
  expect(select(false).map(r=>r.item.id)).toEqual(['new','today']);
  expect(select(true,true).map(r=>r.priority)).toEqual(['schedule',undefined,undefined]);
  expect(select(false,true).map(r=>r.priority)).toEqual(['schedule','task',undefined]);
});
const event=(id:string,tripId='river',time='09:15',zone='Asia/Ho_Chi_Minh'):Entry=>({
  id,href:'/trips/'+tripId+'/planner?stop='+id,read:false,type:'schedule',label:'',createdAt:1,
  schedule:{tripId,title:'Weekend',date,time,zone},
});
const sorted=(rows:Entry[])=>orderNotices(rows,now,'09:00');
const task=(id:string,due:string):Entry=>({
  ...event(id),taskId:id,schedule:{tripId:'river',title:'Weekend',date:due,zone:'Asia/Ho_Chi_Minh'},
});

it('prioritizes the closest change by trip clock and preserves chronology on ties and the cursor input',()=>{
  const input=[event('late','city','22:00'), event('soon'),event('near','coast','08:59'), event('tie','river','08:45')];
  const order=sorted(input);
  expect(order.map(row=>row.item.id)).toEqual(['near','soon','tie','late']);
  expect(order.map(row=>row.title)).toEqual(['Weekend','Weekend',undefined,'Weekend']);
  expect(input.map(row=>row.id)).toEqual(['late','soon','near','tie']);
});
it('calculates the local day across the date line and rejects unusable clock input',()=>{
  const input=[event('yesterday','left','16:00','Pacific/Honolulu'),event('bad','unknown','09:00','invalid'),
    event('overnight','airport','24:00'),event('today','right','16:00','Pacific/Kiritimati')];
  const order=sorted(input);
  expect(order.map(row=>row.item.id)).toEqual(['today','yesterday','bad','overnight']);
  expect(order.filter(row=>row.priority)).toHaveLength(1);
});
it('never promotes acknowledged or inaccessible notices and never restores a redacted group title',()=>{
  const order=sorted([{...event('blocked'),href:null},{...event('read'),read:true},event('next')]);
  expect(order.map(row=>row.priority)).toEqual(['schedule',undefined,undefined]);
  expect(order.find(row=>row.item.id==='blocked')?.title).toBeUndefined();
});
it('handles the device time boundary, overdue tasks and future dates without relying on browser permission',()=>{
  const rows=[task('due',date),task('overdue','2026-05-28'),task('later','2026-05-30')];
  const due=(time:string)=>orderNotices(rows,now,time).filter(row=>row.priority==='task').map(row=>row.item.id);
  expect(due('09:01')).toEqual(['overdue']);
  expect(due('09:00')).toEqual(['due','overdue']);
  expect(due('08:59')).toEqual(['due','overdue']);
});
it('keeps ordinary and legacy events stable without synthesizing priority or mutating the payload',()=>{
  const rows=Array.from({length:64},(_,id)=>({...event(String(id)),schedule:undefined}));
  const output=sorted(rows);
  expect(output.map(row=>row.item)).toEqual(rows);
  expect(output.every(row=>!row.priority && !row.title)).toBe(true);
});
it('separates open invitations from receipts, expired links and read updates without burying today',()=>{
  const invite:Entry={id:'invite',type:'invite',href:'/invites/id',label:'',createdAt:1,read:false};
  const rows=sorted([{...invite,id:'joined',href:'/trips/id'}, {...invite,id:'expired',href:null},
    {...invite,id:'read',read:true},invite,event('today')]);
  expect(rows.map(x=>x.priority)).toEqual(['schedule','invite',undefined,undefined,undefined]);
});
