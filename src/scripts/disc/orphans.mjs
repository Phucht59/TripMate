import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {call} from '../m6-pilot.mjs';
import {installMeter} from '../m6-meter.mjs';
import {enabled,itemRef,subject} from '../../services/api/src/disc/outbox.ts';
import {backfill,drain} from '../../services/api/src/disc/worker.ts';

export async function orphanTest({db,reader,writer,story,load,wait,report,login}){
  assert(enabled());
  await wait(600);
  const initial=await drain(db,{batch:12});
  assert((await backfill(db,'post',20,0)).done);
  await wait(600);
  await drain(db,{batch:12});
  const session=randomUUID().replaceAll('-','');
  const contains=page=>page.items.some(c=>c.id===story.id);
  const visible=async()=>({
    cached:contains(await load(reader,session)),
    fresh:contains(await load()),
    search:contains(await call(reader,'/v1/community?mode=discovery&query=Ha%20Long')),
  });
  const showing={cached:true,fresh:true,search:true},hidden={cached:false,fresh:false,search:false};
  assert.deepEqual(report.before=await visible(),showing);
  const item=itemRef(db,'post',story.id),original=(await item.get()).data();
  const secondary=original.photos.find(p=>p.id!==original.summary.cover);
  assert(secondary);
  const media=db.doc('beta2Media/'+secondary.id),asset=(await media.get()).data();
  try{
    await media.update({sha256:'a'.repeat(64)});
    report.changed=await visible();
    await media.set({...asset,storyId:'elsewhere'});
    report.otherScope=await visible();
  }finally{await media.set(asset)}
  assert.deepEqual(report.changed,hidden);
  assert.deepEqual(report.otherScope,hidden);
  assert.deepEqual(await visible(),showing);
  const {retire}=await import('../../services/api/src/disc/reconcile.ts');
  const owner=original.owner,active={uid:owner,visibility:'public',revision:0,mediaIds:[]};
  const batch=db.batch(),obsolete=[],controls=[];
  const fixture=(path,row,keep=false)=>{
    const ref=db.doc(path);
    batch.create(ref,row);
    if(keep)controls.push([ref,row]);else obsolete.push(ref);
  };
  for(const [id,changes] of [['private',{visibility:'friends'}],['disabled',{uid:'disabled'}],['gonePhoto',{mediaIds:['missing']}]]){
    fixture('beta2Posts/'+id,{...active,...changes},true);
  }
  fixture('members/disabled',{enabled:false,status:'disabling'},true);
  fixture('discRestrictions/post_deleted',{active:true},true);
  fixture('discTrials/historical',{views:10},true);
  for(const id of ['private','disabled','deleted','gonePhoto','guideGone']){
    const kind=id==='guideGone'?'guide':'post';
    const uid=id==='disabled'?id:owner;
    fixture('discItems/'+kind+'_'+id,{kind,id,owner:uid});
    fixture('discJobs/'+kind+'_'+id,{kind,id,subject:subject(uid),status:'failed'});
  }
  fixture('discJobs/thread_deleted',{kind:'post',id:'deleted',discussion:true,status:'pending'});
  fixture('discJobs/thread_'+story.id,{kind:'post',id:story.id,discussion:true,status:'pending',subject:subject(owner)},true);
  fixture('discJobs/unknown',{kind:'post',id:'bad/path'},true);
  await batch.commit();
  // Forward scan cannot visit a document that no longer exists.
  const complete=await backfill(db,'guide',20,1);
  assert(complete.done);
  assert((await db.doc('discItems/guide_guideGone').get()).exists);
  report.forwardMiss=true;
  const meter=installMeter();
  process.env.TRIPMATE_DISC='off';
  try{
    await assert.rejects(retire(db,'other',1),RangeError);
    await assert.rejects(retire(db,'items',-1),RangeError);
    await assert.rejects(retire(db,'items',1,21),RangeError);
    const sdk=meter.start();
    for(const pool of ['items','jobs']){
      const steps=[await retire(db,pool,1,2)];
      assert(!steps[0].done);
      await assert.rejects(retire(db,pool,2,2),/unfinished/);
      for(let i=0;i<20 && !steps.at(-1).done;i++)steps.push(await retire(db,pool,1,2));
      assert(steps.at(-1).done);
      assert.equal(steps.reduce((sum,s)=>sum+s.removed,0),pool==='items'?5:6);
      assert.equal(steps.reduce((sum,s)=>sum+s.skipped,0),pool==='items'?0:1);
      report[pool]=steps;
      for(const prior of [0,1])assert.equal((await retire(db,pool,prior)).scanned,0);
    }
    meter.end();report.sdk=sdk;
    const cli=(args,extra={})=>spawnSync(process.execPath,['--experimental-strip-types','scripts/disc/cleanup.mjs',...args],
      {timeout:20000,encoding:'utf8',windowsHide:true,env:{...process.env,...extra}});
    const run=cli(['items','1']);
    assert.equal(run.status,0,run.stderr.slice(-500));
    assert.equal(JSON.parse(run.stdout).scanned,0);
    assert.equal(cli(['expiry','2']).status,0);
    assert.equal(cli(['expiry','33']).status,1);
    assert.equal(cli(['guide','1']).status,1);
    const resume=cli(['guide','1'],{TRIPMATE_DISC:'on'});
    assert.equal(resume.status,0,resume.stderr.slice(-500));
    assert.deepEqual(JSON.parse(resume.stdout),{done:true,queued:0});
    assert.equal(cli(['jobs','1'],{GCLOUD_PROJECT:'demo-other'}).status,1);
    report.cli={resumed:true,expiry:true,forwardRequiresEnabled:true,otherProjectDenied:true};
    for(const doc of await db.getAll(...obsolete))assert(!doc.exists);
    for(const [ref,row] of controls)assert.deepEqual((await ref.get()).data(),row);
    assert.deepEqual((await item.get()).data(),original);
    // Stale secondary photo invalidates a projection, not the post or the pending recount.
    await media.update({sha256:'b'.repeat(64)});
    try{
      const second=await retire(db,'items',2,20);
      assert.equal(second.trimmed,1);
      assert.equal(second.removed,0);
      const cache=(await item.get()).data();
      assert.deepEqual(cache,{kind:'post',owner,id:story.id,photos:original.photos.filter(p=>p.id!==secondary.id)
        .map(p=>p.id===original.summary.cover && original.cropKey?{...p,cropKey:original.cropKey}:p)});
      assert.equal(cache.photos.length,2);
      assert.equal((await retire(db,'jobs',2,20)).removed,0);
    }finally{await media.set(asset)}
  }finally{process.env.TRIPMATE_DISC='on';meter.close()}
  assert.deepEqual(await visible(),hidden);
  await call(writer,'/v1/discovery/mine?kind=post&id='+story.id,undefined,'GET',404);
  const operator=await login(3);
  process.env.TRIPMATE_DISC_OPERATOR='beta2-demo-ux4';
  const board=await call(operator,'/v1/discovery/admin');
  assert(!contains(board));
  const rebuilt=await backfill(db,'post',20,1);
  assert.equal(rebuilt.queued,1);
  await wait(650);
  const jobs=await drain(db,{batch:12});
  const result=jobs.find(r=>r.result==='ready' && r.reused===2);
  assert(result);
  assert.equal(result.bytes,asset.bytes);
  report.reuse={cached:result.reused,read:result.bytes,original:0,authorHidden:true,adminHidden:true};
  const files=await db.getAll(...story.mediaIds.map(id=>db.doc('beta2Media/'+id)));
  report.reuse.original=files.reduce((sum,file)=>sum+file.get('bytes'),0);
  assert(initial.some(job=>job.result==='ready' && job.bytes===report.reuse.original));
  assert(!(await db.doc('discJobs/post_gonePhoto').get()).exists);
  assert.deepEqual(report.after=await visible(),{...showing,cached:false});
  assert.deepEqual((await call(reader,'/v1/posts/'+story.id)).mediaIds,story.mediaIds);
  report.rebuilt=rebuilt.queued;
}
