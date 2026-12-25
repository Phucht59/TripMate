// Offline only. No database, API, profile mutation or per-viewer serving path.
// The caller supplies one complete snapshot per disposable test subject.
// Grant is a separate simulated authorization, never inferred from personalization.
import {wilson} from './wilson.mjs';
import {rate} from '../../services/api/src/disc/signals.ts';
import {day,lifetime} from '../../services/api/src/disc/learning.ts';

export const rules=Object.freeze({
  subjects:10000,places:32,rows:128,recent:4,between:2*day,window:lifetime,
  minPeople:40,minPair:10,minHours:3,peakFraction:.6,prior:20,minGain:.05,neighbors:2,
});

function contribute(subject,now,topics){
  const {actor,member,grant,preferences:p,rows,bookmarks}=subject;
  if(member?.enabled!==true || member.status==='disabling' || p?.personalized!==true ||
    grant?.purpose!=='test-pairs' || grant.actor!==actor || grant.active!==true ||
    !Number.isSafeInteger(grant.version) || grant.version!==p.version ||
    !Number.isSafeInteger(grant.from) || grant.from<0 || grant.from>now ||
    !Number.isSafeInteger(grant.until) || grant.until<=now ||
    !Array.isArray(p.hidden) || !Array.isArray(p.dismissed??[]) ||
    !Array.isArray(rows) || rows.length>rules.rows || !(bookmarks instanceof Map))return [];
  const kept=new Map();
  for(const row of rows){
    if(row?.kind!=='place' || row.generation!=='catalog' || row.saved!==true)continue;
    const {id,issued,seen,savedAt}=row;
    if(![issued,seen,savedAt].every(Number.isSafeInteger) || issued<grant.from || seen<grant.from ||
      seen<=now-rules.window || seen>now || savedAt>now || savedAt<issued+1000 ||
      savedAt<=now-rules.window || bookmarks.get(id)!==savedAt)continue;
    const tags=topics.get(id);
    if(!tags || p.dismissed?.includes('place:'+id) || p.hidden.some(t=>tags.includes(t)))continue;
    kept.set(id,savedAt);
  }
  return [...kept].sort(([a,x],[b,y])=>y-x || a.localeCompare(b,'en')).slice(0,rules.recent);
}

export function together(subjects,now,topics){
  if(!Number.isSafeInteger(now) || now<rules.window || !(topics instanceof Map) || topics.size>rules.places)
    throw RangeError('invalid comparison scope');
  const actors=new Set(),counts=new Map(),pairs=new Map();
  let people=0;
  for(const subject of subjects){
    const actor=subject.actor;
    if(!/^(sim-[0-9]+|beta2-demo-(owner|companion|viewer|ux[0-9]+))$/.test(actor) ||
      typeof actor!=='string' || actors.has(actor) || actors.size>=rules.subjects)
      throw RangeError('expected one snapshot per test account within the limit');
    actors.add(actor);
    const saved=contribute(subject,now,topics);
    if(!saved.length)continue;
    people++;
    for(const [id] of saved)counts.set(id,(counts.get(id)??0)+1);
    for(const [i,[a,at]] of saved.entries()){
      for(let j=i+1;j<saved.length;j++){
        const [b,bt]=saved[j];
        if(at-bt>rules.between)break;
        const [left,right]=[a,b].sort(),key=left+'|'+right;
        const pair=pairs.get(key)??{left,right,n:0,hours:new Map()};
        pair.n++;
        const hour=Math.floor(at/3600000);
        pair.hours.set(hour,(pair.hours.get(hour)??0)+1);
        pairs.set(key,pair);
      }
    }
  }
  const result=new Map();
  if(people<rules.minPeople)return result;
  for(const {left,right,n,hours} of pairs.values()){
    if(n<rules.minPair || hours.size<rules.minHours)continue;
    // Use adjacent buckets so a rush across an hour boundary is one burst.
    if([...hours].some(([at,count])=>count+(hours.get(at+1)??0)>=rules.peakFraction*n))continue;
    for(const [from,to] of [[left,right],[right,left]]){
      // Excess conditional probability over the destination's own base rate.
      const base=counts.get(to)/people;
      const gain=rate(n,counts.get(from),base,rules.prior)-base;
      if(gain<rules.minGain)continue;
      const list=result.get(from)??[];
      list.push({to,gain});
      list.sort((a,b)=>b.gain-a.gain || a.to.localeCompare(b.to,'en'));
      if(list.length>rules.neighbors)list.pop();
      result.set(from,list);
    }
  }
  // No people, small groups, support, per-person history or confidence in output.
  return new Map([...result].sort(([a],[b])=>a.localeCompare(b,'en'))
    .map(([from,list])=>[from,list.map(edge=>edge.to)]));
}

// On a separate synthetic validation window, compare the same queries.
// Only mismatched outcomes inform the sign test. This is a study heuristic.
export function supported(won,lost){
  if(![won,lost].every(n=>Number.isSafeInteger(n) && n>=0))throw RangeError('invalid holdout');
  return won+lost>=20 && wilson(won,won+lost).interval[0]>.5;
}
