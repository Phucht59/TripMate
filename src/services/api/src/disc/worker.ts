import {invalidate} from './feed.ts';
import {getFirebaseAdmin} from '../../lib/firebase-admin.mjs';
import {randomUUID} from 'node:crypto';
import {FieldPath,type Firestore,type DocumentData,type Transaction} from 'firebase-admin/firestore';
import {entityId} from '@tripmate/api-contract';
import {postCaption} from '@tripmate/api-contract/social';
import {textSketch} from './text.ts';
import {travelText} from '@tripmate/api-contract/search';
import {enabledAuthor,enabledAuthors} from '../community.ts';
import {useListQueries} from '../list-reader.ts';
import {readObject,matchesAsset} from '../media.ts';
import {digest} from '../accounts.ts';
import {reliableScene,analyse,canList,conversation,needsParent,sampleIndices,needsVision,language,languageVersion} from './evidence.ts';
import {readControl,reserve,release} from './limits.ts';
import {cachedFrames,storeFrames} from './crops.ts';
import {canReuse,preprocess,analysePhotos,type Encoder,type Stored} from './photos.ts';
import {attachedPhoto,attachmentIds,photoFields,enabled,live,isolated,itemRef,jobRef,permitted,revision,schedule,sourceRef,subject,type Source} from './outbox.ts';
type Job={discussion?:boolean;backfill?:boolean;kind:Source;id:string;revision:number;generation:string;attempts:number;lease:string;queuedAt:number};
type Options={model?:{version:string;encode:Encoder};maxImages?:number;batch?:number};
const ttl=120000;

export type Result={result:string;degraded?:boolean;pressure?:string;reused?:number;bytes?:number;attempted?:number;queueMs?:number};

function requireWorker(db:Firestore){
  if(!enabled() || db!==getFirebaseAdmin().db ||
    !(isolated() || (live() && getFirebaseAdmin().projectId==='tripmate-518b6')))throw new Error('DISC worker disabled');
}
async function claim(db:Firestore,key:string,maxAttempts:number){
  const ref=db.collection('discJobs').doc(key);
  return db.runTransaction(async tx=>{
    const now=Date.now(),data=(await tx.get(ref)).data();
    if(!data || typeof data.due!=='number' || !(data.due<=now) || data.status==='failed')return null;
    if(data.attempts>=maxAttempts){
      tx.update(ref,{status:'failed',due:null,lease:null});
      return null;
    }
    const job={...data,lease:randomUUID(),due:now+ttl,status:'processing',attempts:data.attempts+1};
    tx.set(ref,job);
    return job as unknown as Job;
  });
}
function identity(row:DocumentData){
  return digest([languageVersion,...(row.mediaIds?.length?[preprocess]:[]),row.uid??row.ownerUid,row.revision??row.version??0,row.mediaIds??[],row.lockCover??true,row.body??row.summary]);
}
async function verified(db:Firestore,job:Job,tx?:Transaction){
  const {kind,id}=job;
  const ref=sourceRef(db,kind,id);
  const row=(await (tx?tx.get(ref):ref.get())).data();
  if(!permitted(kind,row) || revision(kind,row)!==job.revision)return null;
  const owner=kind==='post'?row.uid:row.ownerUid;
  if(!await enabledAuthor(db,owner,undefined,tx??db))return null;
  return {row,owner};
}
async function media(db:Firestore,id:string,owner:string,ids:string[],tx?:Transaction){
  if(!ids.length)return [];
  const refs=ids.map(i=>db.doc('beta2Media/'+i));
  const docs=await (tx?tx.getAll(...refs):db.getAll(...refs));
  const map=new Map(docs.map(s=>[s.id,s.data()]));
  return ids.map(key=>{
    const asset=map.get(key);
    if(!attachedPhoto(asset,id,owner))throw new Error('detached');
    return {id:key,bytes:asset.bytes as number,checksum:String(asset.sha256),load:async()=>{
      if(!live() && !/^https:\/\/127\.0\.0\.1:\d+$/.test(process.env.TRIPMATE_MEDIA_SUPABASE_URL??''))throw new Error('storage');
      const raw=await readObject(key);
      if(!matchesAsset(raw,{bytes:asset.bytes,sha256:asset.sha256}))throw new Error('changed');
      return raw;
    }};
  });
}
async function replies(db:Firestore,id:string,owner:string,tx:Transaction){
  const collection=db.collection('beta2Posts/'+id+'/comments');
  const sample=await tx.get(collection.orderBy(FieldPath.documentId()).limit(40));
  const rows=sample.docs.filter(d=>!d.data().withdrawn);
  const loaded=new Set(sample.docs.map(d=>d.id));
  // Only direct, ambiguous references can require a read outside this sample.
  // Such parents provide context, never another vote.
  const parents=new Set<string>();
  for(const row of rows){
    const parent=row.get('parentId');
    if(parent && !loaded.has(parent) && entityId.safeParse(parent).success && needsParent(row.get('body')))parents.add(parent);
    if(parents.size===4)break;
  }
  const extra=parents.size?await tx.getAll(...[...parents].map(key=>collection.doc(key))):[];
  const context=[...rows,...extra.filter(d=>d.exists && !d.get('withdrawn'))];
  const actors=[...new Set<string>(context.map(d=>d.get('uid')))];
  const authors=await enabledAuthors(db,actors,owner,tx);
  const allowed=new Set(actors.filter((_,i)=>authors[i]));
  const bodies=new Map(context.filter(d=>allowed.has(d.get('uid'))).map(d=>[d.id,d.get('body')]));
  return conversation(rows.filter(d=>allowed.has(d.get('uid'))).map(d=>({
    actor:d.get('uid'),body:d.get('body'),parent:bodies.get(d.get('parentId')),
  })),owner);
}
export async function processJob(db:Firestore,key:string,options:Options={}):Promise<Result>{
  requireWorker(db);
  const {config:{limits}}=await readControl(db);
  const maxAttempts=limits.attempts;
  const job=await claim(db,key,maxAttempts);
  if(!job)return {result:'skipped'};
  const {kind,id}=job;
  const ref=db.collection('discJobs').doc(key),item=itemRef(db,kind,id);
  const finish=async(write:(tx:Transaction)=>Promise<string>)=>db.runTransaction(async tx=>{
    const current=(await tx.get(ref)).data();
    if(current?.generation!==job.generation || current.lease!==job.lease || current.due<=Date.now())return 'superseded';
    return write(tx);
  });
  try{
    if(job.discussion){
      const quota=await reserve(db,{bytes:0,images:0});
      const result=await finish(async tx=>{
        if(!quota.admitted){
          tx.update(ref,{lease:null,attempts:job.attempts-1,status:'pending',due:Date.now()+60000,reason:'quota'});
          return 'deferred';
        }
        const row=(await tx.get(sourceRef(db,'post',id))).data();
        const projection=(await tx.get(item)).data();
        if(!permitted('post',row) || !projection || projection.revision!==revision('post',row) ||
          projection.owner!==row.uid || !await enabledAuthor(db,row.uid,undefined,tx)){
          tx.delete(ref);
          return 'skipped';
        }
        const discussion=await replies(db,id,row.uid,tx);
        tx.update(item,{discussion});
        tx.delete(ref);
        return 'discussion';
      }).finally(async()=>{if(quota.token)await release(db,quota.token).catch(()=>undefined)});
      invalidate(db);
      return {result,attempted:0,bytes:0,queueMs:Date.now()-job.queuedAt};
    }
    const current=await verified(db,job);
    if(!current)return {result:await finish(async tx=>{tx.delete(item);tx.delete(ref);return 'revoked'})};
    const {row,owner}=current;
    const body=kind==='post'?postCaption({body:row.body,mediaIds:row.mediaIds??[]}).text:
      [row.title,row.summary,row.tips,...(row.itinerary??[]).map((d:DocumentData)=>d.label)].join(' ');
    const prior=(await item.get()).data();
    const ids=attachmentIds(kind,row)!;
    const selected=sampleIndices(ids.length,Math.min(limits.images,options.maxImages??limits.images)).map(i=>ids[i]);
    const restricted=language(body).spam>=.5;
    const assets=await media(db,id,owner,restricted?[]:selected);
    const cache:Stored[]=prior && prior.owner===owner?
      cachedFrames(prior.photos??[],prior.summary?.cover,prior.image,prior.cropKey):[];
    const selective=process.env.TRIPMATE_DISC_SELECTIVE==='on' && isolated();
    const unchanged=assets.length>0 && assets.every(a=>cache.some(p=>p.checksum===a.checksum && p.preprocess===preprocess));
    const skipped=selective && (unchanged && prior?.selectiveSkip===true ||
      !needsVision(body,row.placeIds??[],assets.length));
    const model=skipped?undefined:options.model;
    const fresh=assets.filter((a,i)=>!assets.slice(0,i).some(p=>p.checksum===a.checksum) &&
      !canReuse(a,assets.slice(0,i),cache,model?.version));
    const quota=await reserve(db,{bytes:fresh.reduce((total,a)=>total+a.bytes,0),owner,images:model?fresh.length:0,backfill:job.backfill});
    if(!quota.admitted){
      return {result:await finish(async tx=>{
        tx.update(ref,{lease:null,attempts:job.attempts-1,status:'pending',due:Date.now()+60000,reason:'quota'});
        return 'deferred';
      }),pressure:quota.pressure};
    }
    // A busy worker is transient. Retain the job rather than silently replacing
    // the result with a caption-only entry while another batch holds the CPU.
    if(live() && fresh.length && options.model && quota.pressure==='normal' && !quota.infer && job.attempts<maxAttempts){
      return {result:await finish(async tx=>{
        tx.update(ref,{lease:null,status:'pending',due:Date.now()+30000,reason:'busy'});
        return 'deferred';
      }),pressure:quota.pressure};
    }
    const degraded=(!quota.download || (!!model && !!fresh.length && !quota.infer)) || (ids.length>0 && limits.images===0);
    const selectedAssets=quota.download?assets:assets.filter(a=>cache.some(p=>p.checksum===a.checksum && p.preprocess===preprocess));
    const photos=await analysePhotos(selectedAssets,cache,quota.infer?model:undefined)
      .finally(async()=>{if(quota.token)await release(db,quota.token).catch(()=>undefined)});
    const expires=row.editorialCode?row.coverExpires:row.experience?.recheckOn?Date.parse(row.experience.recheckOn+'T00:00:00Z'):null;
    const summary=analyse({kind,body,places:row.placeIds??[],location:row.location,locked:row.lockCover!==false,
      photos:photos.results,guideReady:kind==='guide' && row.tier==='explore',review:row.purpose==='review',
      caution:row.experience?.kind==='caution',sequence:!!row.sequence,dated:!!row.experience,
      expires:expires??undefined});
    // Full text, ordered stops and origin distinguish different routes. Keep
    // the historical key read-only during migration, never renew a prior trial.
    const text=assets.length?'':travelText(body);
    const legacy=digest([owner,assets.length?assets.map(a=>a.checksum).sort():text.slice(0,120)]);
    const fingerprint=assets.length?legacy:digest([kind,owner,text||body.normalize('NFC').trim(),
      row.destination??row.location??'',row.placeIds??[],row.itinerary??row.sequence??null,row.costRange??null]);
    const cover=photos.results.find(p=>p.id===summary.cover);
    const sketch=textSketch(body);
    const outcome=await finish(async tx=>{
      const fresh=await verified(db,job,tx);
      if(!fresh || identity(fresh.row)!==identity(row)){
        tx.delete(item);tx.delete(ref);
        return 'revoked';
      }
      const checked=await media(db,id,owner,assets.map(a=>a.id),tx);
      if(checked.some((a,i)=>assets[i].checksum!==a.checksum))throw new Error('changed');
      // A concurrent withdrawal must conflict with this projection write.
      const discussion=kind==='post'?await replies(db,id,owner,tx):null;
      const createdAt=row.createdAt??row.publishedAt;
      const restriction=(await tx.get(db.doc('discRestrictions/'+item.id))).data();
      let trialStart:number|null=null,trialViews=0;
      if(summary.state==='testing'){
        // A source cannot renew its window by editing its caption. Reposting
        // identical assets under the same author also inherits the older limit.
        const refs=[db.doc('discTrials/'+fingerprint),db.doc('discTrials/'+digest(['source',owner,kind,id]))];
        const lookup=legacy===fingerprint?refs:[...refs,db.doc('discTrials/'+legacy)];
        const history=(await tx.getAll(...lookup)).map(d=>d.data());
        trialStart=Math.min(Date.now(),...history.map(x=>x?.start??Infinity));
        trialViews=Math.max(0,...history.map(x=>x?.views??0));
        refs.forEach((ref,i)=>{
          if(history[i]?.start!==trialStart || history[i]?.views!==trialViews || !history[i]?.subject)
            tx.set(ref,{start:trialStart,views:trialViews,subject:subject(owner)});
        });
      }
      const retry=photos.partial && job.attempts<maxAttempts;
      const searchable=canList(summary.state);
      tx.set(item,{kind,id,revision:job.revision,owner,createdAt,summary,...(skipped?{selectiveSkip:true}:{}),discussion,expires,trialStart,trialViews,fingerprint,
        ...(sketch?{textSketch:sketch}:{}),
        ...(restriction?.active?{review:{action:'restrict',category:restriction.category},reviewRevision:restriction.revision}:{}),
        ...(searchable?{listed:true}:{}),rank:searchable?summary.q:-1,mode:photos.partial?'partial':degraded?'economy':'ready',
        ...storeFrames(photos.results,cover),
        place:row.placeIds?.[0]??null,scene:reliableScene(cover)?.scene??null,
        image:cover?.checksum??null,sourceKey:identity(row),processedAt:Date.now(),generation:job.generation});
      if(photos.partial)tx.update(ref,{status:retry?'pending':'failed',reason:'encoder',lease:null,
        due:retry?Date.now()+backoff(job.attempts):null});
      else tx.delete(ref);
      return photos.partial?'partial':'ready';
    });
    invalidate(db);
    return {result:outcome,degraded,pressure:quota.pressure,bytes:photos.bytes,reused:photos.reused,attempted:photos.attempted,queueMs:Date.now()-job.queuedAt};
  }catch(error){
    const gone=error instanceof Error && ['detached','changed','media-missing'].includes(error.message);
    return {result:await finish(async tx=>{
      if(gone){tx.delete(item);tx.delete(ref);return 'revoked'}
      const failed=job.attempts>=maxAttempts;
      tx.update(ref,{status:failed?'failed':'pending',reason:'analysis',lease:null,
        due:failed?null:Date.now()+backoff(job.attempts)});
      return failed?'failed':'retry';
    })};
  }
}
const backoff=(n:number)=>Math.round(1000*2**n*(1+Math.random()));
export async function drain(db:Firestore,options:Options={}){
  requireWorker(db);
  // Hosted wakes examine at most two keys. A job claim already reads the
  // current control, and all valid policies allow at least one job. Avoid a
  // separate policy read on empty and single-result wakes.
  const requested=options.batch??6;
  const batch=requested<=2?requested:Math.min(requested,(await readControl(db)).config.limits.batch);
  if(!Number.isInteger(batch)||batch<1||batch>20||!Number.isInteger(options.maxImages??5)||
     (options.maxImages??5)<1||(options.maxImages??5)>6)throw new RangeError('batch');
  // Claim re-reads the job under a transaction. Only IDs are needed here.
  const jobs=await db.collection('discJobs').where('due','>=',0).where('due','<=',Date.now()).orderBy('due').limit(batch).select().get();
  const allowed=requested===2 && jobs.size>1?Math.min(batch,(await readControl(db)).config.limits.batch):batch;
  const results:Result[]=[];
  for(const job of jobs.docs.slice(0,allowed))results.push(await processJob(db,job.id,options));
  return results;
}

// Controlled, resumable backfill. Never overwrite an in-flight job or a fresher projection.
export async function backfill(db:Firestore,kind:Source,limit=10,epoch=0){
  requireWorker(db);
  if(!Number.isSafeInteger(epoch)||epoch<0)throw new RangeError('epoch');
  if(!Number.isInteger(limit)||limit<1||limit>20)throw new RangeError('backfill');
  if(!(await readControl(db)).config.limits.backfill)return {done:false,queued:0,paused:true};
  const cursor=db.doc('discCheckpoints/'+kind);
  const result=await db.runTransaction(async tx=>{
    const prior=(await tx.get(cursor)).data();
    const last=prior?.epoch??0;
    if(epoch<last)return {done:true,queued:0};
    // An explicit, monotone epoch starts reconciliation after a disabled interval.
    // Never let a late caller skip an unfinished checkpoint.
    if(epoch>last && prior && !prior.done)throw new Error('unfinished backfill');
    const progress=epoch===last?prior:undefined;
    if(progress?.done)return {done:true,queued:0};
    let query=db.collection(kind==='post'?'beta2Posts':'beta2Guides').orderBy(FieldPath.documentId()).limit(limit);
    if(progress?.after)query=query.startAfter(progress.after);
    // Select only inputs for permission, identity, attachment checks and scheduling.
    const rows=await tx.get(query.select('visibility','withdrawn','editorialCode','coverExpires','moderationUntil','distribute','tier','ownerUid',
      'albumKey','groupId','guideId','uid','revision','version','mediaIds','lockCover','body','summary'));
    const refs=rows.docs.flatMap(doc=>[jobRef(db,kind,doc.id),itemRef(db,kind,doc.id)]);
    const fields=['revision','sourceKey','listed','owner','rank','summary.state'];
    // Most public rows have no pending job. Match the exact keys in
    // this same transaction, including the ones needed for retirement.
    const matches=refs.length>2 && useListQueries(db)
      ? (await Promise.all(['discJobs','discItems'].map(name=>tx.get(db.collection(name)
          .where(FieldPath.documentId(),'in',refs.filter(ref=>ref.parent.id===name)).select(...fields)))))
        .flatMap(page=>page.docs)
      : refs.length?await tx.getAll(...refs,{fieldMask:fields}):[];
    const existing=new Map(matches.map(d=>[d.ref.path,d.data()]));
    // One membership read per distinct author in this bounded batch. Exclude
    // disabled authors even if an older public source survives erasure.
    const author=(row:DocumentData)=>kind==='post'?row.uid:row.ownerUid;
    const owners=[...new Set(rows.docs.flatMap(d=>permitted(kind,d.data())?[author(d.data())]:[]))];
    const members=owners.length?await tx.getAll(...owners.map(uid=>db.doc('members/'+uid)),{fieldMask:['enabled','status']}):[];
    const active=new Set(members.filter(d=>d.get('enabled')===true && d.get('status')!=='disabling').map(d=>d.id));
    // Only recheck media for a new enqueue. Do not recreate detached work
    // that the reverse pass just retired, or re-read unchanged thumbnails.
    const revoked:string[]=[],keys=new Set<string>(),indexOnly:string[]=[];
    const candidates=rows.docs.flatMap(doc=>{
      const source=doc.data();
      const pending=existing.get(jobRef(db,kind,doc.id).path);
      const info=existing.get(itemRef(db,kind,doc.id).path);
      if(!permitted(kind,source) || !active.has(author(source))){
        if(info || pending)revoked.push(doc.id);
        return [];
      }
      if(pending?.revision===revision(kind,source))return [];
      if(info?.sourceKey===identity(source)){
        // Existing projection, no media work. The flag is only an index hint,
        // never permission to return the source. Finish all reads before writes.
        if(info.listed!==true && info.owner===author(source) && info.rank>=0 && canList(info.summary?.state))
          indexOnly.push(doc.id);
        return [];
      }
      const ids=attachmentIds(kind,source);
      if(!ids)return [];
      ids.forEach(key=>keys.add(key));
      return [{id:doc.id,source,ids}];
    });
    const assets=keys.size?await tx.getAll(...Array.from(keys,key=>db.doc('beta2Media/'+key)),{fieldMask:photoFields}):[];
    const media=new Map(assets.map(d=>[d.id,d.data()]));
    for(const id of indexOnly)tx.update(itemRef(db,kind,id),{listed:true});
    revoked.forEach(id=>schedule(db,tx,kind,id));
    let queued=0;
    for(const {id,source,ids} of candidates){
      if(ids.some(key=>!attachedPhoto(media.get(key),id,source.uid)))continue;
      schedule(db,tx,kind,id,source,Date.now(),true);queued++;
    }
    const done=rows.size<limit;
    tx.set(cursor,{epoch,after:rows.docs.at(-1)?.id??null,done});
    return {done,queued,...(indexOnly.length?{listed:indexOnly.length}:{})};
  });
  if('listed' in result && result.listed)invalidate(db);
  return result;
}
