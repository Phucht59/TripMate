import assert from 'node:assert/strict';
import test from 'node:test';
import {day,lifetime} from '../../services/api/src/disc/learning.ts';
import {rules,together,supported} from './together.mjs';

const now=100*day;
const topics=new Map('abcdefgh'.split('').map(id=>[id,[id==='a'?'sea':'other']]));
function actor(i,places,at=now-10000-i*3600000){
  const actor='sim-'+i;
  const rows=[...places].map((id,j)=>({
    id,kind:'place',generation:'catalog',saved:true,issued:at-5000,seen:at-2000,savedAt:at-j*50,
  }));
  return {actor,member:{enabled:true},preferences:{version:7,personalized:true,hidden:[]},
    grant:{purpose:'test-pairs',actor,version:7,from:now-10*day,until:now+day,active:true},
    rows,bookmarks:new Map(rows.map(r=>[r.id,r.savedAt]))};
}
const sample=(count=10,places='ab')=>Array.from({length:48},(_,i)=>actor(i,i<count?places:'c'));
const build=(subjects,at=now)=>together(subjects,at,topics);

test('one independent contribution per pair across devices, reject ambiguous snapshots and small groups',()=>{
  const subjects=sample(9);
  const first=subjects[0];
  first.rows=Array.from({length:100},(_,i)=>({...first.rows[i%2]}));
  assert.equal(build(subjects).size,0);
  assert.throws(()=>build([...subjects,first]),RangeError);
  assert.throws(()=>build([{...first,actor:'not-a-test-member'}]),RangeError);
  assert.equal(build(sample().slice(0,rules.minPeople-1)).size,0);
  assert.deepEqual([...build(sample())],[['a',['b']],['b',['a']]]);
  assert.deepEqual([...build(sample().reverse())],[...build(sample())]);
  assert.throws(()=>together([],now,new Map(Array.from({length:33},(_,i)=>[i,[]]))),RangeError);
  assert.throws(()=>build(Array.from({length:10001},(_,i)=>({actor:'sim-'+i}))),RangeError);
});
test('no implied consent, expired, undone, disabled, stale, hidden or replaced observation can keep a pair alive',()=>{
  for(const change of [
    s=>delete s.grant,s=>s.grant.active=false,s=>s.grant.purpose='analytics',s=>s.grant.actor='sim-5',
    s=>s.grant.version++,s=>s.grant.until=now,s=>s.grant.from=s.rows[0].issued+1,
    s=>s.member.enabled=false,s=>s.member.status='disabling',s=>s.preferences.personalized=false,
    s=>s.preferences.hidden=['sea'],s=>s.preferences.dismissed=['place:b'],
    s=>s.bookmarks.delete('b'),s=>s.bookmarks.set('b',now),s=>s.rows[0].saved=false,
    s=>s.rows[0].generation='legacy',s=>s.rows[0].kind='guide',s=>s.rows[0].seen=now-lifetime,
    s=>s.rows[0].seen=now+1,s=>s.rows[0].savedAt=undefined,
    s=>s.rows[0].issued=s.rows[0].savedAt-999,s=>s.rows=Array(129).fill(s.rows[0]),
    s=>{s.rows[0].savedAt=now+1;s.bookmarks.set('a',now+1)},
  ]){
    const people=sample();
    change(people[0]);
    assert.equal(build(people).size,0,String(change));
  }
  const limited=new Map(topics);limited.delete('b');
  assert.equal(together(sample(),now,limited).size,0);
  assert.equal(build(sample(),now+lifetime).size,0);
});
test('bounded time and contribution, no pair when the support comes from one burst',()=>{
  const input=sample();
  for(let i=0;i<10;i++)input[i]=actor(i,'ab',now-1000);
  assert.equal(build(input).size,0);
  const earlier=sample();
  const b=earlier[0].rows[1],edge=earlier[0].rows[0].savedAt-rules.between;
  const move=at=>{Object.assign(b,{issued:at-2000,seen:at-1000,savedAt:at});earlier[0].bookmarks.set('b',at)};
  move(edge);assert.equal(build(earlier).size,2);
  move(edge-1);assert.equal(build(earlier).size,0);
  const crowded=build(sample(10,'abdefgh'));
  assert.deepEqual([...crowded.keys()],['a','b','d','e']);
  assert([...crowded.values()].every(list=>list.length===2));
});
test('popular background alone has no gain, and a small excess falls below the smoothed threshold',()=>{
  const every=Array.from({length:48},(_,i)=>actor(i,i<15?'ab':'ac'));
  assert(![...build(every)].length);
  // 12/20 - 25/48 > .05, but the posterior excess is only .0396.
  const near=Array.from({length:48},(_,i)=>actor(i,i<12?'ab':i<20?'a':i<33?'b':'c'));
  assert.equal(build(near).size,0);
});

test('two earlier visits cannot make a dominant synchronized burst look independent',()=>{
  const shared=sample(22);
  for(let i=0;i<20;i++)shared[i]=actor(i,'ab',now-1000);
  assert.equal(build(shared).size,0);
  for(let i=0;i<10;i++)shared[i]=actor(i,'ab',now-3600001);
  assert.equal(build(shared).size,0);
});

test('hold back an uncertain improvement or insufficient discordant pairs',()=>{
  assert.throws(()=>supported(-5,40),RangeError);
  assert(!supported(0,0));
  assert(!supported(19,0));
  assert(!supported(14,6));
  assert(!supported(5,25));
  assert(supported(25,5));
});
