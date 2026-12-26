import {call} from '../m6-pilot.mjs';
import {displayCapacity} from '../../services/api/src/disc/delivery.ts';
import {supervise} from './share.mjs';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {installMeter} from '../m6-meter.mjs';
import {invalidate,publicPool} from '../../services/api/src/disc/feed.ts';
import {standard} from '../../services/api/src/disc/rank.ts';
import {assignAuthors,seed} from './measure.mjs';
import {itemRef,jobRef,sourceRef} from '../../services/api/src/disc/outbox.ts';
import {drain} from '../../services/api/src/disc/worker.ts';
import {compact} from '../../services/api/src/disc/feedback.ts';
import {totals} from '../../services/api/src/disc/learning.ts';

function instance(){
  const child=fork(new URL('./instance.mjs',import.meta.url),[],{windowsHide:true});
  supervise(child);
  const stopped=once(child,'exit');
  let resolve,reject;
  const pending=()=>new Promise((ok,fail)=>{resolve=ok;reject=fail});
  const ready=pending();
  child.on('message',msg=>{
    if(msg.ready)resolve();
    else if(msg.error)reject(Error(msg.error));
    else if(msg.result)resolve(msg.result);
  });
  child.on('exit',code=>reject(Error('instance exited '+code)));
  async function send(run){
    const result=pending();
    const timer=setTimeout(()=>reject(Error('instance timeout')),45000);
    try{child.send({run});return await result}finally{clearTimeout(timer)}
  }
  return {ready,send,async close(){if(child.connected)child.disconnect();await stopped}};
}
const ids=p=>p.items.map(c=>c.kind+'_'+c.id);
export async function parallelTest({db,reader,writer,story,wait,report,login}){
  report.displayCapacity=displayCapacity;
  const peers=[instance(),instance()],meter=installMeter({trackAuthors:true});
  try{
    await Promise.all(peers.map(p=>p.ready));
    const [a,b]=peers;
    await wait(550);
    const jobs=await Promise.all(peers.map(p=>p.send({job:jobRef(db,'post',story.id).id})));
    report.jobs=jobs;
    assert.deepEqual(jobs.map(x=>x.result.result).sort(),['ready','skipped']);
    assert.equal(jobs.reduce((s,x)=>s+x.calls,0),1);
    assert.equal(jobs.reduce((s,x)=>s+(x.result.attempted??0),0),3);
    await drain(db,{batch:12});
    const owner=(await sourceRef(db,'post',story.id).get()).get('uid');
    const base=Date.now()-60000;
    await seed(db,owner,0,64,base);
    const request=(url,body,actor=reader,method)=>({url,body,headers:actor.headers,method});
    async function one(p,r,status=200){
      const result=await p.send({requests:[r]});
      assert.equal(result.calls,0);
      if(!r.body)assert.equal(result.sdk.writes,0);
      const page=result.pages[0];
      assert.equal(page.status,status,r.url.split('?')[0]+' got '+page.status+' '+(page.data.code??''));
      return page.data;
    }
    if(process.env.TRIPMATE_DISC_EDITION==='on'){
      const path='/v1/account/discovery';
      await call(reader,path,{...await call(reader,path),personalized:true,
        operationId:crypto.randomUUID().replaceAll('-','').slice(0,20)},'PUT');
    }
    const url='/v1/discovery?session=across';
    if(process.env.TRIPMATE_DISC_AUTHORS!=='off'){
      const authors=['beta2-demo-ux7','beta2-demo-viewer','beta2-demo-ux4'];
      await assignAuthors(db,64,authors);
      invalidate(db);
      const groupMeter=meter.start();
      const pair=await Promise.all(peers.map((worker,i)=>one(worker,request(url+'-group'+i))));
      assert(pair.every(page=>!page.fallback && page.items.length===20 && !JSON.stringify(page).includes('beta2-demo-')));
      assert.equal(groupMeter.queries,4);
      assert.equal(groupMeter.otherAuthors.queries,1);
      const alternate=await publicPool(db,standard,undefined,authors.slice().reverse());
      meter.end();
      assert(!alternate.fallback && alternate.candidates.length>0);
      assert(alternate.candidates.every(c=>!authors.includes(c.author)));
      assert.equal(groupMeter.queries,4);
      assert.equal(groupMeter.writes,0);
      report.sharedGroup={sdk:groupMeter,reversedCacheHit:true};
      await assignAuthors(db,64,[owner]);
      invalidate(db);
    }
    const first=await one(a,request(url));
    assert.equal(first.items.length,20);
    const card=first.items.find(x=>x.id.startsWith('scale-'))??first.items.find(x=>x.kind==='post' && x.id===story.id);
    assert(card && first.nextCursor);
    const follow=url+'&cursor='+first.nextCursor;
    const second=await one(b,request(follow));
    assert.equal(second.items.length,20);
    assert(ids(first).every(id=>!ids(second).includes(id)));
    assert.deepEqual(ids(second),ids(await one(a,request(follow))));
    await one(b,request(follow,undefined,writer),409);
    await one(b,request(follow+'&topic=test'),409);
    const selected=second.items.find(x=>x.id.startsWith('scale-'));
    assert(selected && selected.id!==card.id);
    await sourceRef(db,'post',selected.id).update({visibility:'private'});
    for(const p of peers)assert(!JSON.stringify(await one(p,request(follow))).includes(selected.id));
    report.pagination={distinct:40,repeated:true,wrongOwnerBlocked:true,wrongFilterBlocked:true,revoked:true};
    // The two-author-slot limit can leave just one generated post beside
    // the original story. Hold a genuinely issued receipt across the burst.
    const reservePost=first.items.find(x=>x.id.startsWith('scale-') && x.id!==card.id)??
      second.items.find(x=>x.id.startsWith('scale-') && x.id!==selected.id)??
      (second.nextCursor && (await one(a,request(url+'&cursor='+second.nextCursor))).items.find(x=>x.id.startsWith('scale-')));
    assert(reservePost);
    const click=(target,actor=reader,n=2)=>request('/v1/discovery/feedback',{events:Array.from({length:n},(_,i)=>({
      action:i?'open':'seen',display:target.display}))},actor);
    const stats=async target=>totals((await itemRef(db,'post',target.id).get()).get('buckets'),Date.now());
    await wait(1100);
    await one(b,click(card,writer));
    await one(a,click(selected));
    await one(b,click(card));
    await compact(db);
    assert.equal((await stats(card)).views,1);
    assert.equal((await stats(selected)).views,0);
    await Promise.all(peers.map(p=>one(p,click(card))));
    await compact(db);
    assert.equal((await stats(card)).views,1);
    const saved='/v1/saved/post/'+card.id;
    const bookmark=request(saved,{enabled:true,display:card.display},reader,'PUT');
    await one(b,bookmark);
    await one(a,bookmark);
    await compact(db);
    assert.deepEqual(await stats(card),{views:1,opens:1,kept:1,planned:0,converted:1});
    await one(a,request(saved,{enabled:false},reader,'PUT'));
    await compact(db);
    assert.deepEqual(await stats(card),{views:1,opens:1,kept:0,planned:0,converted:0});
    report.feedback={seen:1,duplicates:0,revoked:0,bookmark:1,afterUndo:0};
    const search='/v1/community?mode=discovery&query=Ha%20Long';
    const cursor=(await one(a,request(search))).nextCursor;
    assert(cursor);
    const more=search+'&cursor='+cursor;
    const slice=await one(b,request(more));
    assert(slice.items.length>0);
    assert.deepEqual(ids(slice),ids(await one(a,request(more))));
    await one(b,request(more,undefined,writer),409);
    await one(b,request(more.replace('Ha%20Long','Hue')),409);
    assert(!JSON.stringify(slice).includes(selected.id));
    report.search={continued:true,wrongOwnerBlocked:true,wrongFilterBlocked:true,revoked:true};
    // Both readers load a previously unseen session concurrently.
    const same=await Promise.all(peers.map(p=>one(p,request(url+'-same'))));
    assert.deepEqual(ids(same[0]),ids(same[1]));
    report.sameSession=true;
    // A shared public topic is pooled across both worker processes. A different
    // location must have its own candidates, even when the session nonce matches.
    invalidate(db);
    const sdk=meter.start();
    const topic=url+'-scoped&topic='+encodeURIComponent('Biển đảo');
    const shared=await Promise.all(peers.map((p,i)=>one(p,request(topic,undefined,i?writer:reader))));
    assert(shared.every(page=>page.items.some(x=>x.id.startsWith('scale-')) && !page.fallback));
    assert.equal(sdk.queries-sdk.otherAuthors.queries,2);
    assert.equal(sdk.otherAuthors.queries,Number(process.env.TRIPMATE_DISC_AUTHORS!=='off'));
    const beforeArea=sdk.queries;
    const area=await one(a,request(url+'-scoped&destination='+encodeURIComponent('Hội An')));
    assert(!area.items.some(x=>x.id.startsWith('scale-')));
    assert.equal(sdk.queries,beforeArea+1);
    const again=await one(b,request(topic.replace('-scoped','-again')));
    assert(again.items.some(x=>x.id.startsWith('scale-')));
    meter.end();
    assert.equal(sdk.queries,beforeArea+1);
    assert.equal(sdk.writes,0);
    report.scoped={sdk,topicShared:true,separateArea:true};
    // The feedback actor has just learned a topic. That opens a different
    // supplemental query and would confound the cold author-rotation cost.
    // Use a separate neutral actor for the burst. Retain the original actor
    // and their real pre-burst receipt for the replay check below.
    const neutral=await login(4);
    const prefs=await call(neutral,'/v1/account/discovery');
    assert.equal(prefs.personalized,false);
    const baselineRequest=url=>request(url,undefined,neutral);
    report.neutralLoad=true;
    const rows=report.loads=[];
    for(const size of [64,640]){
      if(size===640)await seed(db,owner,64,640,base);
      for(const cold of [true,false]){
        const row=await measure({peers,size,cold,request:baselineRequest,removed:selected.id,db,meter});
        rows.push(row);
        console.log('concurrent',size,cold,row.pages,row.ms,row.sdkPerPage);
      }
    }
    // The initial display still fits within its attribution window after the burst.
    const earlier=reservePost;
    assert(earlier);
    await one(b,click(earlier));
    await compact(db);
    assert.equal((await stats(earlier)).views,1);
    report.feedback.afterBurst=1;
    for(const i of [0,1]){
      const reads=r=>r.sdkPerPage.keys+r.sdkPerPage.results;
      assert(reads(rows[i+2])<=reads(rows[i])*1.3);
    }
  }finally{meter.close();await Promise.all(peers.map(p=>p.close()))}
}

function summary(values){
  const sorted=[...values].sort((x,y)=>x-y);
  const p=n=>+sorted[Math.ceil(sorted.length*n)-1].toFixed(2);
  return {p50:p(.5),p95:p(.95),max:p(1)};
}
async function measure({peers,size,cold,request,removed,db,meter}){
  const waves=8,concurrency=4;
  const times=[],bytes=[],totals={keys:0,results:0,queries:0,writes:0,found:0,missing:0};
  let cpuMs=0,maxRSS=0,calls=0,hot=0,ownerCpuMs=0,ownerRSS=0;
  for(let i=0;i<waves;i++){
    if(cold)invalidate(db);
    const start=process.cpuUsage(),owner=meter.start();
    const batches=await Promise.all(peers.map((p,j)=>p.send({
      requests:Array.from({length:concurrency},(_,k)=>request('/v1/discovery?session='+[size,cold,i,j,k].join('-')))
    })));
    meter.end();
    const used=process.cpuUsage(start);
    ownerCpuMs+=(used.user+used.system)/1000;
    ownerRSS=Math.max(ownerRSS,process.memoryUsage().rss);
    for(const key of Object.keys(totals))totals[key]+=owner[key];
    const wavesQueries=batches.reduce((n,x)=>n+x.sdk.queries,owner.queries);
    assert.equal(owner.writes,0);
    const extra=owner.otherAuthors;
    assert.equal(extra.queries,Number(cold && process.env.TRIPMATE_DISC_AUTHORS!=='off'));
    assert(extra.results<=8);
    assert(owner.results-extra.results<=48+32);
    assert(wavesQueries-extra.queries<=3,'duplicate pool reads in one wave: '+wavesQueries);
    if(!wavesQueries)hot++;
    for(const batch of batches){
      const {pages,sdk}=batch;
      assert.equal(pages.length,concurrency);
      assert.equal(sdk.writes,0);
      assert.equal(batch.calls,0);
      assert(sdk.queries<=3 && sdk.results<=48+32);
      for(const key of Object.keys(totals))totals[key]+=sdk[key];
      cpuMs+=batch.cpuMs;
      calls+=batch.calls;
      maxRSS=Math.max(maxRSS,batch.rss);
      for(const page of pages){
        assert.equal(page.status,200);
        assert.equal(page.data.fallback,false);
        assert.equal(page.data.items.length,20);
        assert.equal(new Set(ids(page.data)).size,20);
        assert(!JSON.stringify(page.data).includes(removed));
        times.push(page.ms);bytes.push(page.bytes);
      }
    }
  }
  assert(Object.values(totals).every(Number.isFinite));
  return {size,cold,waves,workers:peers.length,perWorker:concurrency,pages:times.length,
    ms:summary(times),bytes:summary(bytes),sdkPerPage:Object.fromEntries(Object.entries(totals).map(([key,n])=>[key,n/times.length])),
    hotWaves:hot,supervisorCpuMs:+ownerCpuMs.toFixed(2),supervisorMaxRSS:ownerRSS,modelCalls:calls,cpuMs:+cpuMs.toFixed(2),workerMaxRSS:maxRSS};
}
