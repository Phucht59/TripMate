import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {call} from '../m6-pilot.mjs';
import {installMeter} from '../m6-meter.mjs';
import {assignAuthors,seed} from './measure.mjs';
import {drain} from '../../services/api/src/disc/worker.ts';
import {invalidate,serve} from '../../services/api/src/disc/feed.ts';
import {itemRef,sourceRef} from '../../services/api/src/disc/outbox.ts';

const key=()=>randomBytes(10).toString('hex');
const scenarios={home:{},related:{surface:'related',placeId:'ha-long',limit:6},topic:{topic:'Biển đảo'},area:{destination:'Hạ Long'}};
export async function authorsTest({db,reader,story,wait,login,report,p,shot}){
  const owner=(await sourceRef(db,'post',story.id).get()).get('uid');
  const base=Date.now()-60000;
  const targets=[];
  for(const [i,body] of [
    'Hạ Long, đi thuyền buổi sớm. Nên mang nước vì bến xa, vé 80k.',
    'Hạ Long. Sáng đi bộ ra bãi biển sớm lúc 6h. Nên mua vé trước.',
    'Hạ Long, chèo kayak. Nên mang theo nước và mũ.',
  ].entries()){
    const actor=await login(3+i);
    const {id}=await call(actor,'/v1/community',{operationId:key(),kind:'status',body,visibility:'public',
      placeIds:['ha-long'],mediaIds:[],guideId:null});
    await sourceRef(db,'post',id).update({createdAt:base-86400000*(i+1)});
    targets.push(id);
  }
  await wait(600);
  for(let i=0;i<3;i++)if(!(await drain(db,{batch:12})).length)break;
  const subjects=await db.getAll(...targets.map(id=>itemRef(db,'post',id)));
  report.quality=subjects.map(d=>d.get('rank'));
  assert(report.quality.every(q=>q>=55 && q<69));
  assert.equal(new Set([...subjects.map(d=>d.get('owner')),owner]).size,4);
  const load=(params,session=key(),user=reader)=>call(user,'/v1/discovery?'+new URLSearchParams({...params,session}));
  const match=(page,id)=>page.items.some(c=>c.id===id);
  const selected=page=>page.items.filter(r=>targets.includes(r.id));
  const probe=async()=>{
    const rows={};
    for(const [name,params] of Object.entries(scenarios)){
      const page=await load(params);
      assert(!page.fallback);
      const posts=page.items.filter(r=>r.kind==='post');
      rows[name]={alternatives:selected(page).length,authors:new Set(posts.map(r=>r.value.author.handle)).size,
        heavy:posts.filter(c=>c.id.startsWith('scale-')).length};
    }
    return rows;
  };
  report.small=await probe();
  if(report.stage==='lookup')return (await import('./lookup.mjs')).lookupTest({db,owner,base,report,targets,scenarios,wait});
  if(report.stage==='groups')return groups({db,reader,owner,base,probe,report,selected,load,p,shot,targets});
  report.load=[];report.cost=[];
  for(const size of [64,640]){
    await seed(db,owner,size===64?0:64,size,base);
    invalidate(db);
    const all=await probe();
    await call(reader,'/v1/profiles/demo-companion/block',{enabled:true},'PUT');
    const blocked=await probe();
    await call(reader,'/v1/profiles/demo-companion/block',{enabled:false},'PUT');
    report.load.push({size,all,blocked});
    if(size===64){
      const setWindow=async trialStart=>{
        const batch=db.batch();
        for(let i=0;i<size;i++)batch.update(itemRef(db,'post','scale-'+String(i).padStart(5,'0')),{trialStart});
        await batch.commit();invalidate(db);
      };
      await setWindow(base-8*86400000);
      report.expired=await probe();
      await setWindow(base);
      assert(Object.values(report.expired).every(row=>!row.heavy && row.alternatives>=2),'expired crowd');
    }
    await compare(db,size,selected,report);
    if(size===640){
      const stable=key();
      const page=await load(scenarios.area,stable);
      assert.deepEqual(page.items.map(c=>c.id),(await load(scenarios.area,stable)).items.map(c=>c.id));
      assert(page.nextCursor);
      const second=await load({...scenarios.area,cursor:page.nextCursor},stable);
      assert(second.items.every(c=>!page.items.some(other=>c.id===other.id)));
      const held=selected(page)[0].id;
      const path='/v1/posts/'+held+'/hidden';
      const previous=key();
      await call(reader,path,{operationId:previous,hidden:true},'PUT');
      await call(reader,path,{operationId:key(),hidden:false,previous:key()},'PUT',409);
      assert(!JSON.stringify(await load(scenarios.area,stable)).includes(held));
      await call(reader,path,{operationId:key(),hidden:false,previous},'PUT');
      assert(match(await load(scenarios.area),held));
      await p.setViewportSize({width:390,height:844});
      await p.bringToFront();
      await p.goto('/places/ha-long');
      const panel=p.locator('.tm-place-links');
      await panel.getByRole('button',{name:'Trải nghiệm liên quan',exact:true}).click();
      const link=panel.locator(targets.map(id=>'a[href*="'+id+'"]').join(',')).first();
      await link.waitFor();
      await panel.scrollIntoViewIfNeeded();await wait(400);await shot('authors');
      const url=new URL(await link.getAttribute('href'),p.url());
      const opened=url.searchParams.get('post');
      assert(targets.includes(opened));
      await link.click();await p.locator('.tm-place-story').waitFor();
      assert.equal(new URL(p.url()).searchParams.get('post'),opened);
      await sourceRef(db,'post',held).update({visibility:'private'});
      for(const s of [stable,key()])assert(!JSON.stringify(await load(scenarios.area,s)).includes(held));
      report.verified={staleUndoDenied:true,hidden:true,undo:true,revoked:true,stable:true,pages:2,opened:true};
    }
  }
  for(const group of report.load)for(const side of [group.all,group.blocked]){
    assert(Object.values(side).every(r=>r.alternatives>=2 && r.authors>=2),JSON.stringify(side));
    assert(Object.values(group.blocked).every(r=>!r.heavy));
  }
}

async function compare(db,size,selected,report,shape){
  const meter=installMeter({trackAuthors:true}),prior=process.env.TRIPMATE_DISC_AUTHORS;
  try{
    for(const [name,params] of Object.entries(scenarios)){
      for(const mode of ['off','on']){
        process.env.TRIPMATE_DISC_AUTHORS=mode;
        for(const cold of [true,false]){
          const samples=[];
          for(let i=0;i<(cold?3:8);i++){
            if(cold)invalidate(db);
            const sdk=meter.start(),start=performance.now();
            const page=await serve(db,'beta2-demo-owner',{...params,session:'diversity-'+(shape?shape+'-':'')+size+'-'+name+'-'+cold+'-'+i});
            const ms=performance.now()-start;
            meter.end();
            const count=selected(page).length;
            assert(!page.fallback);
            if(mode==='on')assert(count>=(shape?1:2),JSON.stringify({shape,size,name,count}));
            else assert.equal(count,0);
            assert.equal(sdk.otherAuthors.queries,Number(cold && mode==='on'));
            assert(sdk.otherAuthors.results<=8);
            assert.equal(sdk.writes,0);
            const maxQueries=name==='related'?4:name==='home'?3:2;
            assert.equal(sdk.queries,cold?maxQueries+Number(mode==='on'):0);
            assert(sdk.results<=(name==='related'?36:48)+(mode==='on'?8:0)+32);
            samples.push({ms,count,...sdk});
          }
          const sorted=samples.map(a=>a.ms).sort((a,b)=>a-b);
          const percentile=p=>+sorted[Math.ceil(samples.length*p)-1].toFixed(2);
          const max=k=>Math.max(...samples.map(a=>a[k]));
          const additional=Math.max(...samples.map(a=>a.otherAuthors.results));
          const row={size,shape,name,mode,cold,additional,requests:samples.length,queries:max('queries'),results:max('results'),keys:max('keys'),
            alternatives:Math.min(...samples.map(s=>s.count)),writes:max('writes'),p50:percentile(.5),p95:percentile(.95)};
          report.cost.push(row);
          if(size===640){
            const earlier=report.cost.find(r=>r.size===64 && r.shape===shape && r.name===name && r.mode===mode && r.cold===cold);
            assert(row.keys+row.results<=1.3*(earlier.keys+earlier.results));
          }
        }
      }
    }
  }finally{
    if(prior===undefined)delete process.env.TRIPMATE_DISC_AUTHORS;else process.env.TRIPMATE_DISC_AUTHORS=prior;
    meter.close();invalidate(db);
  }
}

async function groups({db,reader,owner,base,probe,report,selected,load,p,shot,targets}){
  // Repeat the test on the same IDs, varying only authorship of generated
  // sources and projections. Keep account IDs out of the report.
  const later='beta2-demo-ux7',last='beta2-demo-viewer';
  const patterns={pair:[owner,later],skew:[later,later,later,owner],trio:[owner,later,last]};
  const existing=await db.getAll(...[owner,later,last].map(uid=>db.doc('members/'+uid)));
  assert(existing.every(r=>r.get('enabled')===true));
  report.groups=[];report.cost=[];
  for(const size of [64,640]){
    await seed(db,owner,size===64?0:64,size,base);
    for(const [shape,owners] of Object.entries(patterns)){
      await assignAuthors(db,size,owners);
      invalidate(db);
      const all=await probe();
      report.groups.push({size,shape,all});
      await compare(db,size,selected,report,shape);
    }
  }
  const old=key();
  const original=await load(scenarios.related,old);
  assert(original.items.some(c=>c.id.startsWith('scale-')));
  for(const handle of ['demo-companion','demo-ux7','demo-viewer'])
    await call(reader,'/v1/profiles/'+handle+'/block',{enabled:true},'PUT');
  report.blocked=await probe();
  const refreshed=await load(scenarios.related,old);
  assert(!refreshed.items.some(c=>c.id.startsWith('scale-')));
  assert(!JSON.stringify(refreshed).includes('authorSlot'));
  report.previousSession={hadLoad:true,removed:true,alternatives:selected(refreshed).length};
  const meter=installMeter();
  try{
    report.afterBlock={};
    for(const [name,params] of Object.entries(scenarios)){
      const sdk=meter.start();
      const page=await serve(db,'beta2-demo-owner',{...params,session:'blocked-'+name});
      meter.end();
      assert.equal(sdk.writes,0);
      assert(!page.items.some(c=>c.id.startsWith('scale-')));
      report.afterBlock[name]={alternatives:selected(page).length,keys:sdk.keys,items:page.items.length};
    }
  }finally{meter.close()}
  assert(report.groups.every(g=>Object.values(g.all).every(r=>r.alternatives>=1)),'missing other authors');
  assert(Object.values(report.blocked).every(r=>!r.heavy && r.alternatives>=2),'blocked authors displaced available posts');
  const session=key(),page=await load(scenarios.area,session);
  const visible=selected(page)[0].id;
  assert(!JSON.stringify(page).includes('beta2-demo-'));
  await p.setViewportSize({width:360,height:800});
  await p.bringToFront();
  await p.goto('/places/ha-long');
  const panel=p.locator('.tm-place-links');
  await panel.getByRole('button',{name:'Trải nghiệm liên quan',exact:true}).click();
  const link=panel.locator(targets.map(id=>'a[href*="'+id+'"]').join(',')).first();
  await link.waitFor();
  await panel.scrollIntoViewIfNeeded();
  await shot('groups');
  await sourceRef(db,'post',visible).update({visibility:'private'});
  for(const s of [session,key()])assert(!JSON.stringify(await load(scenarios.area,s)).includes(visible));
  report.revoked=true;
  for(const handle of ['demo-companion','demo-ux7','demo-viewer'])
    await call(reader,'/v1/profiles/'+handle+'/block',{enabled:false},'PUT');
  const restored=await load(scenarios.related,old);
  assert(restored.items.some(c=>c.id.startsWith('scale-')));
  assert(!JSON.stringify(restored).includes(visible));
  assert(!JSON.stringify(restored).includes('authorSlot'));
  report.previousSession.unblocked=true;
}
