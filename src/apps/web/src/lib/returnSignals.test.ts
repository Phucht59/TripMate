import {expect,it} from 'vitest';
import {observe,summary,type Signal} from './returnSignals';
const day=86400000;
it('counts only ordered outcomes on the same place once the seven day window closes',()=>{
  const rows:Signal[]=[
    {kind:'view-place',ref:'one',at:0},{kind:'view-place',ref:'two',at:0},
    {kind:'plan-place',ref:'two',at:day},{kind:'save-place',ref:'one',at:day},
    {kind:'save-place',ref:'two',at:2*day},{kind:'plan-place',ref:'one',at:7*day},
    {kind:'plan-place',ref:'two',at:7*day+1},{kind:'plan-post',ref:'story',at:day},
  ];
  expect(summary(rows,6*day).places).toEqual([0,0,0]);
  expect(summary(rows,8*day)).toMatchObject({places:[2,2,1],posts:1});
  expect(summary(rows,42*day).places).toEqual([0,0,0]);
});
it('only counts qualifying observations and never double counts a matching question',()=>{
  const sent:Signal[]=[{kind:'question',at:0,ref:'post'},{kind:'question',at:0,ref:'other'}];
  const first=observe(sent,'question',new Set(['post']),day);
  expect(summary(first,day-1).questions).toEqual([0,0]);
  expect(summary(observe(first,'question',new Set(['post','other']),day+1),day+1).questions).toEqual([1,2]);
  expect(sent[0].outcome).toBeUndefined();
});
it('requires a new observation of an activity after a full day and a timely journal revisit',()=>{
  const rows:Signal[]=[{kind:'suggestion',at:0,ref:'trip/item'},{kind:'recap',at:0,ref:'trip'}];
  const refs=new Set(['trip/item','trip']);
  expect(summary(observe(rows,'suggestion',refs,day-1),day).planned).toEqual([0,1]);
  expect(summary(observe(rows,'suggestion',refs,day),day).planned).toEqual([1,1]);
  expect(summary(observe(rows,'recap',refs,1000),7*day).recaps).toEqual([0,1]);
  expect(summary(observe(rows,'recap',refs,day*3),7*day).recaps).toEqual([1,1]);
  expect(summary(observe(rows,'recap',refs,day*8),8*day).recaps).toEqual([0,1]);
});
it('measures a useful action on day seven, excluding passive visits and old events',()=>{
  const rows:Signal[]=[{kind:'question',at:0},{kind:'opened',at:7*day}];
  expect(summary(rows,day).d7).toBeNull();
  expect(summary(rows,8*day).d7).toBe(false);
  expect(summary([...rows,{kind:'answer',at:7*day+400}],8*day).d7).toBe(true);
  expect(summary(rows,40*day).questions).toEqual([0,0]);
});

it('counts saved work, postcards and votes, excluding page opens and duplicate days',()=>{
  const start=Date.UTC(2026,1,8,12);
  const rows:Signal[]=[{kind:'plan-place',at:start},{kind:'opened',at:start+day},
    {kind:'postcard',at:start+day},{kind:'group-response',at:start+7*day},{kind:'save-place',at:start+7*day}];
  expect(summary(rows,start+day).d1).toBeNull();
  expect(summary(rows,start+8*day)).toMatchObject({d1:true,d7:true,usefulDays:3,postcards:1,contributions:1});
  expect(summary(rows,start+38*day)).toMatchObject({d1:null,d7:null,usefulDays:0});
});
