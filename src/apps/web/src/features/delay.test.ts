import {it,expect} from 'vitest';
import {delayedDay} from '@tripmate/api-contract/journey';

const zone='Asia/Ho_Chi_Minh';
const now=Date.parse('2026-12-26T07:40:00+07:00');
const day=['06:00','08:00','09:15','11:00'].map((time,i)=>({
  time,date:'2026-12-26',id:'stop'+i,visit:{minutes:60},
}));
const intent={first:'stop1',minutes:45,strategy:'absorb' as const,travel:[0,0,0]};

it('retains earlier visits and consumes slack only when requested',()=>{
  const rows=day.map((s,i)=>i===3?{...s,timeLocked:true as const}:s);
  expect(delayedDay(rows,zone,intent,now)).toEqual({times:['06:00','08:45','09:45','11:00'],changed:[1,2]});
  expect(delayedDay(rows,zone,{...intent,strategy:'shift'},now)).toEqual({times:['06:00','08:45','10:00','11:00'],changed:[1,2]});
  expect(delayedDay(rows,zone,{...intent,travel:[15,15,15]},now)).toEqual({issue:'locked',index:3});
  expect(delayedDay(rows,zone,{...intent,first:'stop0'},now)).toEqual({issue:'past',index:0});
  expect(delayedDay(rows,zone,{...intent,travel:[0]},now)).toEqual({issue:'count',index:0});
});
it('preserves timed tickets and moves to the next valid window when available',()=>{
  const windows=[{open:'11:00',close:'12:00'}];
  const rows=day.map((s,i)=>i===3?{...s,visit:{minutes:60,windows}}:s);
  expect(delayedDay(rows,zone,{...intent,minutes:80},now)).toEqual({issue:'locked',index:3});
  const split=day.map((s,i)=>i===2?{...s,visit:{minutes:30,windows:[{open:'09:00',close:'10:00'},{open:'10:10',close:'11:00'}]}}:s);
  expect(delayedDay(split,zone,intent,now)).toMatchObject({times:['06:00','08:45','10:10','11:00']});
});
it('supports relative days and fails closed for nonexistent wall times and overnight spills',()=>{
  const input={...intent,first:'stop0',travel:[]};
  expect(delayedDay([{...day[0],date:null,dayIndex:1}],zone,input,now)).toMatchObject({times:['06:45']});
  expect(delayedDay([{...day[0],time:'23:00'}],zone,input,now)).toMatchObject({issue:'overnight'});
  expect(delayedDay([{...day[0],date:'2027-03-14',time:'01:30'}],'America/New_York',input,now)).toMatchObject({issue:'clock'});
});
