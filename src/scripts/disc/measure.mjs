import assert from 'node:assert/strict';
import sharp from 'sharp';
import {randomUUID} from 'node:crypto';
import {call} from '../m6-pilot.mjs';
import {installMeter,measurePage} from '../m6-meter.mjs';
import {invalidate,serve} from '../../services/api/src/disc/feed.ts';
import {drain} from '../../services/api/src/disc/worker.ts';
import {itemRef,sourceRef} from '../../services/api/src/disc/outbox.ts';
import {analyse,canList} from '../../services/api/src/disc/evidence.ts';

export async function measure({stage,p,reader,writer,db,cdp,wait,report,story,model,metrics,shot}){
  const meter=installMeter({trackAuthors:stage==='scale'});
  try{
    await wait(600);
    const sdk=meter.start();
    const jobs=await drain(db,{batch:12,model:stage==='measure-a'?undefined:model});
    meter.end();
    report.ingest={sdk,jobs,metrics:metrics.slice()};
    const count=metrics.length;
    if(stage==='scale'){
      await scale({reader,db,meter,report,story});
    }else{
      report.runs=[];
      for(const width of [390,1440]){
        await p.setViewportSize({width,height:width===390?844:900});
        for(const pass of ['cold','warm']){
          if(pass==='cold'){
            invalidate(db);
            await cdp.send('Network.clearBrowserCache');
          }
          const sdk=meter.start(),start=Date.now();
          await p.goto('/explore');
          await p.locator('.tm-moment').first().waitFor({timeout:15000});
          const visibleMs=Date.now()-start;
          await wait(850);meter.end();
          const explore={...await measurePage(p),visibleMs,sdk};
          const storyPresent=!!await p.locator('[data-feed-id="'+story.id+'"]').count();
          report.runs.push({width,pass,explore,storyPresent});
          if(pass==='cold')await shot('home-'+width);
          assert(storyPresent);
        }
      }
    }
    if(stage!=='scale'){
      const path='/v1/posts/'+story.id;
      const get=accept=>reader.tab.request.get(path+'/media/'+story.mediaIds[0],{headers:{...reader.headers,accept}});
      report.variants=[];
      for(const accept of ['image/webp','image/webp;variant=feed','image/webp;variant=tile']){
        const result=await get(accept);
        assert.equal(result.status(),200);
        const bytes=await result.body();
        const {width,height}=await sharp(bytes).metadata();
        report.variants.push({accept,width,height,size:bytes.length,returned:result.headers()['content-type']});
      }
      assert(report.variants[2].size<report.variants[0].size);
      assert(report.variants[2].width<=480);
      await call(writer,path,{operationId:randomUUID().replaceAll('-','').slice(0,20),baseRevision:0,visibility:'private',body:'Thử thu hồi'},'PATCH');
      assert.equal((await get('image/webp;variant=tile')).status(),404);
      report.tileRevoked=true;
    }
    assert.equal(metrics.length,count);
    report.inferencesOnRead=0;
  }finally{meter.close()}
}

// Synthetic text sources with one shared author stress pagination and permission reads.
// Build projections with the same classifier, bypass ingress only for load generation.
export async function seed(db,owner,start,end,base){
  for(let offset=start;offset<end;offset+=180){
    const batch=db.batch();
    for(let i=offset;i<Math.min(end,offset+180);i++){
      const id='scale-'+String(i).padStart(5,'0');
      const body='Hạ Long, tuyến '+i+'. Đi thuyền ngắm bình minh lúc 5h30. Nên hỏi giá trước khi chèo kayak, vé 80k, mang theo nước và đi bộ ra bến.';
      const summary=analyse({kind:'post',body,places:['ha-long'],photos:[]});
      assert(summary.q>=55,JSON.stringify(summary.quality));
      const createdAt=base-1000*i;
      batch.create(sourceRef(db,'post',id),{uid:owner,body,kind:'status',visibility:'public',placeIds:['ha-long'],
        mediaIds:[],heartCount:0,commentCount:0,createdAt});
      batch.create(itemRef(db,'post',id),{kind:'post',id,owner,summary,revision:0,rank:summary.q,listed:canList(summary.state),
        createdAt,trialStart:base,place:'ha-long',generation:randomUUID(),fingerprint:id});
    }
    await batch.commit();
  }
}
// Only changes generated load fixtures, never real community posts.
export async function assignAuthors(db,size,owners){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  for(let start=0;start<size;start+=200){
    const batch=db.batch();
    for(let i=start;i<Math.min(size,start+200);i++){
      const id='scale-'+String(i).padStart(5,'0'),uid=owners[i%owners.length];
      batch.update(sourceRef(db,'post',id),{uid});
      batch.update(itemRef(db,'post',id),{owner:uid});
    }
    await batch.commit();
  }
}

const ids=r=>r.items.map(x=>x.kind+'_'+x.id);
async function scale({db,meter,reader,report,story}){
  const owner=(await sourceRef(db,'post',story.id).get()).get('uid');
  const base=Date.now()-60000;
  const rows=report.scale=[];
  for(const size of [64,640]){
    await seed(db,owner,size===64?0:64,size,base);
    invalidate(db);
    const url='/v1/discovery?session=repeat'+size;
    const first=await call(reader,url);
    assert.equal(first.items.length,20);
    assert.deepEqual(ids(first),ids(await call(reader,url)));
    assert(first.nextCursor);
    const second=await call(reader,url+'&cursor='+first.nextCursor);
    assert.equal(second.items.length,20);
    assert(ids(first).every(id=>!ids(second).includes(id)));
    const target=second.items.find(x=>x.id.startsWith('scale-'));
    assert(target);
    await call(reader,'/v1/posts/'+target.id+'/hidden',{operationId:crypto.randomUUID().replaceAll('-','').slice(0,20),hidden:true},'PUT');
    const refreshed=await call(reader,url+'&cursor='+first.nextCursor);
    assert(!JSON.stringify(refreshed).includes(target.id));
    // A diversified page may have just one card from this author. Re-read
    // the page where the second controlled source was actually offered.
    const sibling=x=>x.id!==target.id && x.id.startsWith('scale-');
    let source=second.items.find(sibling);
    let verify=url+'&cursor='+first.nextCursor;
    if(!source && second.nextCursor){
      verify=url+'&cursor='+second.nextCursor;
      source=(await call(reader,verify)).items.find(sibling);
    }
    if(!source){verify=url;source=first.items.find(sibling)}
    assert(source,'missing controlled revocation candidate');
    assert((await call(reader,verify)).items.some(x=>x.id===source.id));
    await sourceRef(db,'post',source.id).update({visibility:'private'});
    assert(!JSON.stringify(await call(reader,verify)).includes(source.id));
    report.pagination={distinct:40,stable:true,hidden:true,revoked:true};
    for(const cold of [true,false]){
      const samples=[];
      const runs=cold?12:500;
      const cpu=process.cpuUsage();
      for(let i=0;i<runs;i++){
        if(cold)invalidate(db);
        const sdk=meter.start();
        const t=performance.now();
        const page=await serve(db,'beta2-demo-owner',{session:'scale-'+size+'-'+cold+'-'+i});
        const ms=performance.now()-t;
        meter.end();
        assert.equal(page.items.length,20);
        assert.equal(sdk.writes,0);
        const extra=sdk.otherAuthors;
        assert(sdk.results-extra.results<=48 && sdk.queries-extra.queries<=3);
        assert(extra.queries<=1 && extra.results<=8);
        if(cold)assert.equal(extra.queries,Number(process.env.TRIPMATE_DISC_AUTHORS!=='off'));
        samples.push({ms,additional:extra.results,extraQueries:extra.queries,keys:sdk.keys,results:sdk.results,queries:sdk.queries,bytes:Buffer.byteLength(JSON.stringify(page)),
          story:page.items.some(x=>x.id===story.id)});
      }
      const elapsed=process.cpuUsage(cpu);
      const summarize=k=>{
        const s=samples.map(x=>x[k]).sort((a,b)=>a-b);
        return {p50:s[Math.ceil(runs*.5)-1],p95:s[Math.ceil(runs*.95)-1],max:s.at(-1)};
      };
      const row={size,cold,runs,ms:summarize('ms'),keys:summarize('keys'),results:summarize('results'),additional:summarize('additional'),extraQueries:summarize('extraQueries'),bytes:summarize('bytes'),
        hot:samples.filter(x=>!x.queries).length,story:samples.filter(x=>x.story).length,writes:0,
        cpuMs:(elapsed.system+elapsed.user)/1000,rss:process.memoryUsage().rss};
      console.log('scale',size,cold,row.ms,row.keys,row.story);
      rows.push(row);
    }
  }
  assert(rows[2].keys.p95<=rows[0].keys.p95*1.3);
  assert(rows[3].keys.p95<=rows[1].keys.p95*1.3);
}
