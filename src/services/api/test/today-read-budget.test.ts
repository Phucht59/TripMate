import type { DocumentData, Firestore, Transaction } from 'firebase-admin/firestore';
import { afterEach, expect, it, vi } from 'vitest';
import { indexLegacyCalendar, pointerForMember } from '../src/today-index.ts';

const day='2027-04-10', last='2027-04-15';
const account='beta2Accounts/mai', directory=account+'/trips';
const progress=account+'/maintenance/trip-calendar-v1';
const flexible={state:'OPEN',ownerUid:'mai',revision:4,startDate:day,endDate:null,
  scheduleWindow:{revision:4,throughDay:last}};

function calendar(){
  const rows=new Map<string,DocumentData>();
  const writes=new Map<string,DocumentData>();
  const requests:string[][]=[];
  const ref=(path:string)=>({path,collection:(name:string)=>collection(path+'/'+name)});
  const collection=(path:string)=>({
    path,doc:(id:string)=>ref(path+'/'+id),orderBy(){return this;},limit(){return this;},
  });
  const snapshot=(path:string)=>({
    ref:ref(path),id:path.split('/').at(-1),exists:rows.has(path),
    data:()=>rows.get(path),get:(field:string)=>rows.get(path)?.[field],
  });
  const transaction={
    get:async({path}:{path:string})=>{
      requests.push([path]);
      if(path!==directory)return snapshot(path);
      const docs=[...rows.keys()].filter(key=>key.startsWith(path+'/')).map(snapshot);
      return {docs,size:docs.length};
    },
    getAll:async(...refs:{path:string}[])=>{
      requests.push(refs.map(item=>item.path));
      return refs.map(item=>snapshot(item.path));
    },
    set:({path}:{path:string},data:DocumentData)=>writes.set(path,data),
  } as unknown as Transaction;
  const store={doc:ref,collection,runTransaction:(run:(tx:Transaction)=>unknown)=>run(transaction)} as unknown as Firestore;
  function add(id:string,trip:DocumentData=flexible){
    rows.set(directory+'/'+id,{id});
    rows.set('beta2Trips/'+id,trip);
    rows.set('beta2Trips/'+id+'/plans/current',{revision:4,activities:[{date:last},{date:null},{date:day}]});
  }
  const plans=()=>requests.map(batch=>batch.filter(path=>path.endsWith('/plans/current'))).filter(batch=>batch.length);
  return {store,transaction,rows,writes,plans,add};
}

afterEach(()=>vi.unstubAllEnvs());

it('rebuilds 36 flexible calendar pointers from current trip headers without downloading any itineraries',async()=>{
  vi.stubEnv('TRIPMATE_TODAY_INDEX','on');
  const {store,add,plans,writes}=calendar();
  for(let i=0;i<36;i++)add('trip'+i);
  expect(await indexLegacyCalendar(store,'mai')).toBe(true);
  expect(writes.get(progress)).toEqual({after:'trip35'});
  for(let i=0;i<36;i++)expect(writes.get(directory+'/trip'+i)).toEqual({id:'trip'+i,fromDay:day,throughDay:last});
  expect(plans()).toHaveLength(0);
});

it('coalesces only necessary fallback plans after checking grants and blocks',async()=>{
  vi.stubEnv('TRIPMATE_TODAY_INDEX','on');
  const {store,add,rows,plans,writes}=calendar();
  add('current');
  add('missing',{...flexible,scheduleWindow:null});
  add('stale',{...flexible,scheduleWindow:{revision:3,throughDay:'2027-04-17'}});
  add('invalid',{...flexible,scheduleWindow:{revision:4,throughDay:'2027-04-31'}});
  add('before',{...flexible,scheduleWindow:{revision:4,throughDay:'2027-04-01'}});
  for(const id of ['revoked','blocked','viewer','expired','blockedByMe']){
    add(id,{...flexible,ownerUid:id,scheduleWindow:null});
    rows.set('beta2Trips/'+id+'/grants/mai',{state:id==='revoked'?'REVOKED':'ACTIVE',role:id==='viewer'?'VIEWER':'EDITOR',
      ...(id==='expired' && {expiresAt:{toMillis:()=>0}})});
  }
  rows.set('beta2Accounts/blocked/blocks/mai',{});
  rows.set(account+'/blocks/blockedByMe',{});
  expect(await indexLegacyCalendar(store,'mai')).toBe(true);
  const fallback=['missing','stale','invalid','before'];
  expect(writes.size).toBe(6);
  for(const id of ['current',...fallback])expect(writes.get(directory+'/'+id)).toEqual({id,fromDay:day,throughDay:last});
  expect(writes.get(progress)).toEqual({complete:true});
  expect(plans()).toEqual([fallback.map(id=>'beta2Trips/'+id+'/plans/current')]);
});

it('uses the same validated hint for a new member and honors the calendar switch',async()=>{
  vi.stubEnv('TRIPMATE_TODAY_INDEX','on');
  const {store,transaction,add,plans}=calendar();
  add('new');
  expect(await pointerForMember(store,transaction,'new',flexible)).toEqual({id:'new',fromDay:day,throughDay:last});
  expect(await pointerForMember(store,transaction,'new',{...flexible,endDate:day})).toEqual({id:'new',fromDay:day,throughDay:day});
  expect(await pointerForMember(store,transaction,'new',{...flexible,startDate:null})).toEqual({id:'new'});
  expect(await pointerForMember(store,transaction,'new')).toEqual({id:'new'});
  vi.stubEnv('TRIPMATE_TODAY_INDEX','off');
  expect(await pointerForMember(store,transaction,'new',flexible)).toEqual({id:'new'});
  expect(plans()).toHaveLength(0);
});

it('does not retain grants or a previous end day when the next transaction changes the role or revision',async()=>{
  vi.stubEnv('TRIPMATE_TODAY_INDEX','on');
  const {store,add,rows,writes,plans}=calendar();
  const root='beta2Trips/shared',grant=root+'/grants/mai';
  add('shared',{...flexible,ownerUid:'lan'});
  rows.set(grant,{role:'COMPANION',state:'ACTIVE'});
  expect(await indexLegacyCalendar(store,'mai')).toBe(true);
  expect(writes.get(directory+'/shared')?.throughDay).toBe(last);
  writes.clear();
  rows.set(root,{...flexible,ownerUid:'lan',revision:5});
  rows.set(root+'/plans/current',{revision:5,activities:[]});
  rows.set(grant,{role:'VIEWER',state:'ACTIVE'});
  expect(await indexLegacyCalendar(store,'mai')).toBe(false);
  expect(writes.has(directory+'/shared')).toBe(false);
  expect(plans()).toHaveLength(0);
  rows.set(grant,{role:'EDITOR',state:'ACTIVE'});
  expect(await indexLegacyCalendar(store,'mai')).toBe(true);
  expect(plans()).toEqual([[root+'/plans/current']]);
  expect(writes.get(directory+'/shared')?.throughDay).toBe(day);
});
