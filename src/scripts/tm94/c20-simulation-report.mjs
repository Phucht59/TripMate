// Read only synthetic results. This report cannot be imported as a C20 observation form.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';

const stamp=process.argv[2];
assert.match(stamp,/^\d{14}$/);
const root=join('.local','tm94','simulations',stamp);
const {trip}=JSON.parse(await readFile(new URL('./fixtures/companion.json',import.meta.url),'utf8'));
const rows=[];
for(const id of ['S01','S02','S03','S04','S05']){
  const session=JSON.parse(await readFile(join(root,id+'.json'),'utf8'));
  assert(session.synthetic && session.id===id);
  const {width,height,elapsedMs,history,events,errors}=session;
  const observed=events.at(-1);
  assert.equal(observed.action,'observed');
  const saved=new Set(observed.saved);
  const second=events.find(e=>e.action==='saved' && e.count===2);
  const single=observed.plans.length===1;
  const plan=single?observed.plans[0]:[];
  const pinned=new Set(plan.map(r=>r.place).filter(p=>p && saved.has(p)));
  const morning=plan.length===2 && plan.every(a=>a.date===trip.start && /^(0\d|1[01]):[0-5]\d$/.test(a.time)) &&
    plan[0].time<plan[1].time;
  const reopened=history.at(-1).path.endsWith('/planner') &&
    events.filter(e=>e.action==='read-trip' && e.status===200).length>=2;
  rows.push({id,width,height,elapsedMs,secondSaveMs:second?.ms??null,
    clicks:history.filter(h=>h.verb==='click').length,saved:saved.size,matchingPins:pinned.size,
    tripCount:observed.plans.length,morning,reopened,errors:errors.length,
    passed:elapsedMs>0 && elapsedMs<=180000 && single && pinned.size===2 && morning && reopened});
}
console.log(JSON.stringify({synthetic:true,stamp,passed:rows.filter(r=>r.passed).length,rows},null,2));
