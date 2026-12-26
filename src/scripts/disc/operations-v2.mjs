import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {installMeter} from '../m6-meter.mjs';
import {call} from '../m6-pilot.mjs';
import {fixtures} from './supply-v2.mjs';
import {invalidate,serve} from '../../services/api/src/disc/feed.ts';
import {compact,sweep} from '../../services/api/src/disc/feedback.ts';
import {metrics as visits} from './metrics.mjs';

const describe=values=>{
  const n=values.length,x=[...values].sort((a,b)=>a-b);
  return {n,min:x[0],p75:x[Math.ceil(n*.75)-1],median:(x[Math.floor(n/2)]+x[Math.floor((n-1)/2)])/2,max:x.at(-1),
    ...(n>=30?{p95:x[Math.ceil(n*.95)-1]}:{})};
};
export async function operations({p,report,db,wait,metrics,login}){
  const auth=p.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await p.goto('/trips');
  const reader={tab:p,headers:{authorization:(await auth).headers().authorization}};
  const rows=await fixtures(db);
  const meter=installMeter({trackRepeated:true}),ops=report.ops={},phases=report.phases={};
  report.sources={posts:rows.length,authors:new Set(rows.map(r=>r.owner)).size};
  const record=async(name,fn)=>{
    const sdk=meter.start(),start=performance.now();
    try{return await fn()}finally{
      meter.end();
      ops[name]={ms:performance.now()-start,...sdk};
    }
  };
  try{
    for(const [phase,count] of [['cold',12],['warm',60]]){
      const samples=[];
      for(let i=0;i<count;i++){
        if(phase==='cold')invalidate(db);
        const sdk=meter.start(),start=performance.now();
        const page=await serve(db,'beta2-demo-owner',{session:'many-'+phase+'-'+i});
        meter.end();
        assert.equal(sdk.writes,0);assert.equal(page.items.length,20);assert(!page.fallback);
        const posts=page.items.filter(x=>x.kind==='post');
        assert(posts.length);
        samples.push({...sdk,ms:performance.now()-start,posts:posts.length,
          authors:new Set(posts.map(x=>rows.find(r=>r.id===x.id).owner)).size});
      }
      phases[phase]=Object.fromEntries(Object.keys(samples[0]).map(k=>[k,describe(samples.map(r=>r[k]))]));
      phases[phase].hits=samples.filter(s=>!s.queries).length;
    }
    assert.equal(metrics.length,0);
    const path='/v1/account/discovery';
    const current=await call(reader,path);assert(!current.personalized);
    await record('enable',()=>call(reader,path,{...current,personalized:true,operationId:randomBytes(10).toString('hex')},'PUT'));
    const writer=await login(0);
    const read=()=>call(writer,path);
    const state=await read();
    const edit=(actor,profile,patch,status=200)=>call(actor,path,{...profile,...patch,operationId:randomBytes(10).toString('hex')},'PUT',status);
    const hide='place:ha-long__tren-vinh';
    await edit(reader,state,{dismissed:[hide]});
    assert((await read()).dismissed.includes(hide));
    await edit(writer,state,{personalized:false},409);
    const verify=async()=>{
      let cursor;
      const session=randomBytes(7).toString('hex'),ids=[];
      // The full directory plus editorial and community fixtures now exceeds 120 cards.
      const cursors=new Set();
      for(let n=0;n<32;n++){
        const result=await call(writer,'/v1/discovery?session='+session+(cursor?'&cursor='+cursor:''));
        ids.push(...result.items.filter(c=>c.kind==='place').map(c=>c.id));
        if(!result.nextCursor)return ids;
        assert(!cursors.has(result.nextCursor),'Repeated discovery cursor');
        cursors.add(result.nextCursor);
        cursor=result.nextCursor;
      }
      throw Error('Incomplete list');
    };
    const only=await verify();
    assert(only.includes('ha-long') && !only.includes('ha-long__tren-vinh') && only.some(id=>id.startsWith('ha-long__')));
    await edit(writer,await read(),{dismissed:['place:ha-long']});
    assert(!(await verify()).some(id=>id==='ha-long'||id.startsWith('ha-long__')));
    await edit(reader,await call(reader,path),{dismissed:[]});
    assert((await verify()).includes('ha-long__tren-vinh'));
    report.sessions={staleUpdate:409,oneHidden:true,wholePlaceHidden:true,restored:true};
    const page=await record('page',()=>call(reader,'/v1/discovery?session=cost-071'));
    assert.equal(ops.page.writes,0);
    const card=page.items.find(x=>x.kind==='post');assert(card);
    const url='/v1/saved/post/'+card.id;
    await wait(1100);
    const send=()=>call(reader,'/v1/discovery/feedback',{events:['seen','open'].map(action=>({action,display:card.display}))});
    await record('feedback',send);await record('replay',send);
    await record('save',()=>call(reader,url,{enabled:true,display:card.display},'PUT'));
    await record('compact',()=>compact(db));
    report.saved=await visits(db);
    await record('undo',()=>call(reader,url,{enabled:false},'PUT'));
    await record('afterUndo',()=>compact(db));
    report.undone=await visits(db);
    const snapshot=await db.collection('discFeedback').limit(3).get();
    assert.equal(snapshot.size,1);
    report.jsonBytes=Buffer.byteLength(JSON.stringify(snapshot.docs[0].data()));
    const enabled=await read();
    await record('disableAndPurge',()=>edit(reader,enabled,{personalized:false}));
    assert.equal((await db.collection('discFeedback').limit(1).get()).size,0);
    const size=async()=>Buffer.byteLength(JSON.stringify((await db.collection('discFeedback').limit(3).get()).docs.map(d=>d.data())));
    const oldSize=await size();
    await record('staleAfterOptOut',send);
    const disabled=await call(reader,'/v1/discovery?session=opt-out-071');
    await wait(1100);
    await record('optedOut',()=>call(reader,'/v1/discovery/feedback',{events:[{action:'seen',display:disabled.items[0].display}]}));
    assert.equal(ops.staleAfterOptOut.writes+ops.optedOut.writes,0);
    assert.equal(await size(),oldSize);
    assert(!(await db.doc('beta2Accounts/beta2-demo-owner/settings/discovery').get()).get('learning')?.length);
    await edit(reader,await read(),{personalized:true});
    await send();
    assert.equal((await db.collection('discFeedback').limit(1).get()).size,0);
    const next=await call(reader,'/v1/discovery?session=fresh-072');
    await wait(1100);
    await call(reader,'/v1/discovery/feedback',{events:[{action:'seen',display:next.items.find(x=>x.kind==='post').display}]});
    assert.equal((await db.collection('discFeedback').limit(1).get()).size,1);
    report.optOut={erased:true,staleReplayRejected:true,renewed:true};
    await record('sweep',()=>sweep(db,Date.now()+40*86400000));
    assert.equal((await db.collection('discFeedback').limit(1).get()).size,0);
    assert.equal(report.saved.usefulRate,1);assert.equal(report.undone.usefulRate,0);
    report.modelCalls=metrics.length;
  }finally{meter.close()}
}
