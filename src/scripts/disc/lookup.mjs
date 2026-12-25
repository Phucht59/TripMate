import assert from 'node:assert/strict';
import {seed,assignAuthors} from './measure.mjs';
import {installMeter} from '../m6-meter.mjs';
import {backfill,drain} from '../../services/api/src/disc/worker.ts';
import {publicPool,invalidate,serve} from '../../services/api/src/disc/feed.ts';
import {itemRef,jobRef} from '../../services/api/src/disc/outbox.ts';
import {focus,otherAuthors} from '../../services/api/src/disc/partitions.ts';
import {standard} from '../../services/api/src/disc/rank.ts';

const summary=samples=>{
  const sorted=[...samples].sort((a,b)=>a-b);
  const at=p=>+sorted[Math.ceil(p*sorted.length)-1].toFixed(2);
  return {n:sorted.length,p50:at(.5),p95:at(.95)};
};
async function migrate(db,targets,excluded,report,wait){
  const setup=await backfill(db,'post',20,0);
  assert(setup.done);
  report.setup=setup;
  if(setup.queued){await wait(650);await drain(db,{batch:12})}
  const refs=targets.map(id=>itemRef(db,'post',id));
  const docs=await db.getAll(...refs);
  const batch=db.batch();
  for(const doc of docs){
    const {listed,...old}=doc.data();
    assert.equal(listed,true,'worker must project searchable posts');
    batch.set(doc.ref,old);
  }
  await batch.commit();
  const topic={kind:'topic',key:'Biển đảo'};
  const find=async mode=>{
    process.env.TRIPMATE_DISC_LOOKUP=mode;
    const sample=await publicPool(db,standard,topic,excluded);
    assert(!sample.fallback);
    return sample.candidates.filter(c=>targets.includes(c.id)).length;
  };
  invalidate(db);
  const legacy=await find('legacy'),missing=await find('flag');
  assert.equal(legacy,3);
  assert.equal(missing,0);
  const run=async (epoch,interrupt=false)=>{
    const steps=[];
    for(let i=0;i<24;i++){
      const step=await backfill(db,'post',2,epoch);
      steps.push(step);
      if(i===0 && interrupt){
        assert(!step.done);
        await assert.rejects(backfill(db,'post',2,2),/unfinished/);
      }
      if(step.done)return {batches:steps.length,listed:steps.reduce((n,x)=>n+(x.listed??0),0),
        queued:steps.reduce((n,x)=>n+x.queued,0)};
    }
    assert.fail('migration did not finish');
  };
  const first=await run(1,true);
  assert.equal(first.listed,3);
  const work=await db.getAll(...targets.map(id=>jobRef(db,'post',id)));
  assert(work.every(d=>!d.exists));
  const restored=await find('flag');
  assert.equal(restored,3);
  for(const [i,d] of (await db.getAll(...refs)).entries())assert.deepEqual(d.data(),docs[i].data());
  const replay=await run(1),second=await run(2);
  assert.equal(replay.listed+second.listed,0);
  assert.equal(replay.batches,1);
  assert.equal(first.queued+replay.queued+second.queued,0);
  report.migration={legacy,missing,restored,first,replay,second,interruption:true,unchanged:true};
}
export async function lookupTest(context){
  const prior=process.env.TRIPMATE_DISC_LOOKUP;
  try{await compareQueries(context)}
  finally{
    if(prior===undefined)delete process.env.TRIPMATE_DISC_LOOKUP;
    else process.env.TRIPMATE_DISC_LOOKUP=prior;
  }
}
async function compareQueries({db,owner,base,report,targets,scenarios,wait}){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  const excluded=[owner,'beta2-demo-ux7','beta2-demo-viewer'].sort();
  await migrate(db,targets,excluded,report,wait);
  await seed(db,owner,0,640,base);
  await assignAuthors(db,640,excluded);
  const ref=db.collection('discItems');
  const target=await itemRef(db,'post',targets[0]).get();
  const hidden={...target.data(),id:'denied',owner:'a-ignored',rank:-1,summary:{...target.get('summary'),state:'community_only'}};
  delete hidden.listed;
  await itemRef(db,'post',hidden.id).set(hidden);
  // Two eligible documents by a single author deliberately have document
  // IDs and quality in opposite sort orders. The old order must survive.
  for(const [id,rank] of [['000-early',55],['zzz-late',82]])
    await itemRef(db,'post',id).set({...target.data(),id,rank});
  const meter=installMeter({trackAuthors:true});
  report.bench=[];
  try{
    for(const [name,input] of Object.entries(scenarios)){
      const part=focus(input);
      let q=ref;
      if(part?.kind==='related')q=q.where('place','==',part.key);
      if(part?.kind==='topic'||part?.kind==='area')
        q=q.where('summary.'+part.kind+'s','array-contains',part.key);
      const choices={
        intervals:otherAuthors(db,standard,excluded,part,true),
        twoRanges:q.where('owner','not-in',excluded).where('rank','>=',0).orderBy('owner').orderBy('rank','desc').limit(8),
        flag:otherAuthors(db,standard,excluded,part,false),
      };
      const mode=Object.keys(choices),times=mode.map(()=>[]),sizes=mode.map(()=>0),orders=mode.map(()=>true);
      const errors=new Set();
      let reference;
      // Rotate the first query, warm each once, keep the very same documents.
      for(let i=-1;i<21;i++)for(let j=0;j<mode.length;j++){
        const pos=(j+i+mode.length)%mode.length,k=mode[pos];
        if(errors.has(k))continue;
        const sdk=meter.start(),start=performance.now();
        let page;
        try{
          page=await choices[k].select('id','owner','rank','summary.state','summary.areas','summary.topics','summary.labels').get();
        }catch(e){
          if(k!=='twoRanges')throw e;
          errors.add(k);report.queryError=e.code??'invalid';continue;
        }finally{meter.end()}
        const ms=performance.now()-start;
        assert.equal(sdk.queries,1);
        assert.equal(sdk.writes,0);
        assert.equal(sdk.results,page.size);
        assert(page.size<=8 && page.docs.every(d=>!excluded.includes(d.get('owner')) && d.get('rank')>=0));
        const ids=page.docs.map(d=>d.id);
        assert(targets.every(id=>ids.includes(itemRef(db,'post',id).id)));
        reference??=ids;
        assert.deepEqual([...ids].sort(),[...reference].sort());
        orders[pos]&&=ids.join()===reference.join();
        if(k==='flag')assert.deepEqual(ids,reference);
        if(i>=0)times[pos].push(ms);
        sizes[pos]=page.size;
      }
      for(const [i,k] of mode.entries())if(!errors.has(k))
        report.bench.push({name,mode:k,...summary(times[i]),results:sizes[i],sameOrder:orders[i]});
    }
    const more=db.batch();
    const extras=Array.from({length:12},(_,i)=>'lookup-extra-'+String(i).padStart(2,'0'));
    for(const [i,id] of extras.entries())more.set(itemRef(db,'post',id),{...target.data(),id,rank:55+i});
    await more.commit();
    const topic=focus(scenarios.topic);
    const capped=async legacy=>(await otherAuthors(db,standard,excluded,topic,legacy).select('id').get()).docs.map(d=>d.id);
    const legacy=await capped(true),flag=await capped(false);
    assert.equal(legacy.length,8);
    assert.deepEqual(legacy,flag);
    const byRank=(await ref.where('summary.topics','array-contains',topic.key).where('owner','not-in',excluded)
      .where('rank','>=',0).orderBy('owner').orderBy('rank','desc').limit(8).select('id').get()).docs.map(d=>d.id);
    assert.equal(byRank.length,8);
    assert.notDeepEqual([...legacy].sort(),[...byRank].sort());
    report.capped={limit:8,sameOrder:true,changedWithRank:byRank.filter(id=>!legacy.includes(id)).length};
    const cleanup=db.batch();
    for(const id of ['000-early','zzz-late','denied',...extras])cleanup.delete(itemRef(db,'post',id));
    await cleanup.commit();
    await projectionCosts(db,report);
    await pageCosts({db,scenarios,meter,report,targets});
  }finally{meter.close();invalidate(db)}
}

async function pageCosts({db,scenarios,meter,report,targets}){
  const modes=['legacy','flag'];
  report.pages=[];
  for(const [name,input] of Object.entries(scenarios)){
    const n=name==='topic'?31:11;
    const runs=[[],[]];
    for(let i=0;i<n;i++){
      let baseline;
      for(const pos of [i%2,1-i%2]){
        process.env.TRIPMATE_DISC_LOOKUP=modes[pos];
        invalidate(db);
        const sdk=meter.start(),start=performance.now();
        const page=await serve(db,'beta2-demo-owner',{...input,session:'lookup-'+name+'-'+i});
        const ms=performance.now()-start;
        meter.end();
        assert(!page.fallback);
        assert.equal(sdk.writes,0);
        assert.equal(sdk.otherAuthors.queries,1);
        assert(sdk.otherAuthors.results<=8);
        const entries=page.items.map(c=>[c.kind,c.id,c.reason,c.cover,c.version]);
        assert(entries.some(([,id])=>targets.includes(id)));
        const sample={entries,keys:sdk.keys,queries:sdk.queries,results:sdk.results,additional:sdk.otherAuthors.results};
        if(baseline)assert.deepEqual(sample,baseline);
        else baseline=sample;
        runs[pos].push({ms,...sample});
      }
    }
    const gain=runs[0].map((r,i)=>r.ms-runs[1][i].ms);
    const times=runs.map(rows=>summary(rows.map(r=>r.ms)));
    const row=runs[0][0];
    report.pages.push({name,legacy:times[0],flag:times[1],pairedMs:summary(gain),faster:gain.filter(v=>v>0).length,
      maxKeys:Math.max(...runs[0].map(r=>r.keys)),queries:row.queries,results:row.results,additional:row.additional,
      identicalEntries:true,identicalReads:true,writes:0});
  }
}

async function projectionCosts(db,report){
  const {candidateFields,fromRow,available}=await import('../../services/api/src/disc/feed.ts');
  const legacy=['kind','id','owner','rank','createdAt','summary.type','summary.topics','summary.areas',
    'review.action','review.until','discussion','buckets','summary.labels','summary.hash','summary.state','fingerprint',
    'textSketch','generation','place','scene','image','expires','trialStart','trialViews'];
  const ref=db.collection('discItems');
  const now=Date.now();
  const compare=async q=>{
    const sample=async fields=>(await q.select(...fields).get()).docs.map(d=>d.data());
    const full=await sample(legacy);
    const lean=await sample(candidateFields);
    const project=rows=>{
      const usable=rows.filter(row=>available(row,now));
      return usable.map(r=>({...fromRow(r,now,usable),generation:r.generation}));
    };
    assert.deepEqual(project(lean),project(full));
    const bytes=rows=>Buffer.byteLength(JSON.stringify(rows));
    assert(bytes(lean)<bytes(full));
    return {results:lean.length,images:lean.filter(r=>r.summary.hash).length,fullBytes:bytes(full),
      leanBytes:bytes(lean),sameCandidates:true};
  };
  const ranked=await compare(ref.where('rank','>=',0).orderBy('rank','desc').limit(48));
  assert.equal(ranked.results,48);
  const mixed=await compare(ref.where('createdAt','>',0).orderBy('createdAt','desc').limit(16));
  report.projection={ranked,mixed};
}
