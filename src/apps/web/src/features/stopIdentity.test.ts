import {expect,it} from 'vitest';
import type {PlannerDraft} from '@/state/workspace';
import {replaceStop} from './stopIdentity';

const original={tripId:'trip',activityId:'stop',operationId:'op',baseRevision:1,
  title:'Cà phê Tùng',placeId:'vn-ca-phe-tung',time:'09:15',dayIndex:'',date:'2027-01-02',
  privateNote:'riêng',sharedNote:'hẹn',visit:{minutes:60,windows:[{open:'07:00',close:'22:00'}]}} satisfies PlannerDraft;
const venue={name:'Thủy Tạ',placeId:'vn-thuy-ta'};
it('replaces a provider title without carrying its opening windows, leaving the original restorable',()=>{
  const update=replaceStop(original,original.title,venue);
  expect({...original,...update}).toMatchObject({title:venue.name,time:'09:15',placeId:venue.placeId,privateNote:'riêng',
    replacedTitle:original.title,priorHours:original.visit.windows});
  expect(update.visit).toEqual({minutes:60});
  expect(original.visit.windows[0].open).toBe('07:00');
  expect(replaceStop({...original,...update},venue.name,{name:'B',placeId:'b'}).title).toBe('B');
});
it('preserves a title typed by the user and does not bind external coordinates to a catalogue ID',()=>{
  for(const title of ['Gặp bạn',original.title]){
    const update=replaceStop({...original,title,customTitle:true},original.title,
      {name:venue.name,label:'Thủy Tạ, Hà Nội',coordinates:[21,105]});
    expect(update).toMatchObject({title,placeId:'',location:'Thủy Tạ, Hà Nội',coordinates:[21,105],suggestedTitle:venue.name});
  }
  expect(replaceStop({...original,title:'Gặp bạn'},original.title,venue).title).toBe('Gặp bạn');
  expect(replaceStop(original,original.title,{name:'a'.repeat(160)}).title).toHaveLength(120);
});
