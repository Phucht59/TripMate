// Local cold-start evaluation. Neither editorial labels nor ballots enter the ranker.
import {readFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {assessGuide} from '@tripmate/api-contract/social';
import {travelText} from '@tripmate/api-contract/search';
import {discoverPosts} from '../../services/api/src/discovery.ts';
import {catalog} from '../../services/api/src/catalog.ts';
import {analyse,language,languageVersion,sampleIndices} from '../../services/api/src/disc/evidence.ts';
import {analysePhotos,preprocess} from '../../services/api/src/disc/photos.ts';
import {fromRow,available} from '../../services/api/src/disc/feed.ts';
import {diversify,standard} from '../../services/api/src/disc/rank.ts';
import {textSketch} from '../../services/api/src/disc/text.ts';
import {prepare} from './labels.mjs';
import {hash,save} from './pack.mjs';
import {encoder} from './encoder.mjs';

const seed='disc-cold-1';
const viewer={version:0,personalized:false,prefer:[],hidden:[],less:[],authors:[]};
function inputs(key){
  const {kept,trainEnd,validationEnd,images}=key;
  const samples=kept.map(({source,split,...sample})=>sample);
  const verified=prepare({trainEnd,validationEnd,samples},undefined,new Map(Object.entries(key.pixelKeys??images)));
  const splits=new Map(verified.kept.map(row=>[row.source,row.split]));
  if(kept.some(r=>!splits.has(r.id)||splits.get(r.id)!==r.split))throw Error('unverified split');
  if(new Set(kept.map(r=>r.source)).size!==kept.length)throw Error('duplicate source');
  const rows=kept.filter(r=>r.split==='test').map(r=>{
    if(r.photos.length>1 && r.lockCover===undefined)throw Error('specify album lockCover');
    if(r.guide && (r.photos.length || r.placeIds?.length))throw Error('inconsistent guide');
    const guide=r.guide?{...r.guide,destination:r.place,summary:r.body}:null;
    const places=guide?[...new Set(guide.itinerary.flatMap(d=>d.placeIds))]:r.placeIds??[];
    if(places.some(id=>!catalog.has(id)))throw Error('unknown catalog reference');
    const body=guide?[guide.title,guide.summary,guide.tips,...guide.itinerary.map(d=>d.label)].join(' '):r.body;
    return {kind:guide?'guide':'post',id:r.source,anonymous:r.id,owner:r.author,photos:r.photos,
      body,guide,places,location:r.place,locked:r.lockCover!==false,review:r.review===true,createdAt:Date.parse(r.date)};
  });
  if(!rows.length)throw Error('empty test split');
  return rows.sort((a,b)=>a.createdAt-b.createdAt||a.id.localeCompare(b.id,'en'));
}
function classify(row,mode,now){
  const body=mode==='B_noCaption'?'':row.body;
  const photos=mode==='B_noImages'?[]:mode==='A'?row.frames.map(({semantic,...frame})=>frame):row.frames;
  const guideReady=row.guide?assessGuide(row.guide,catalog).criteria.every(c=>c.met):false;
  const summary=analyse({kind:row.kind,places:row.places,location:row.location,locked:row.locked,review:row.review,body,photos,guideReady});
  const cover=photos.find(p=>p.id===summary.cover);
  const fingerprint=hash(JSON.stringify(row.assets.length?[row.owner,[...row.assets].sort()]:
    [row.kind,row.owner,travelText(body)||body.trim(),row.location,row.places,row.guide?.itinerary??null,null]));
  return {kind:row.kind,owner:row.owner,id:row.id,createdAt:row.createdAt,summary,
    rank:summary.q,trialStart:now,trialViews:0,fingerprint,image:cover?.checksum,scene:cover?.semantic?.scene,
    place:row.places[0],textSketch:textSketch(body)};
}
function order(rows,mode,now){
  if(mode==='M12'){
    const legacy=rows.map(row=>({id:row.id,visibility:'public',author:{handle:row.owner},createdAt:row.createdAt,
      body:row.body,mediaIds:row.photos,placeIds:row.places,placeHints:row.places.map(p=>catalog.get(p)),
      location:row.location,purpose:row.review?'review':undefined}));
    return discoverPosts(legacy,{}).slice(0,20).map(p=>({id:p.id,cover:p.mediaIds.length?1:null}));
  }
  const approved=rows.map(row=>classify(row,mode,now)).filter(r=>available(r,now,standard));
  const covers=new Map(approved.map(r=>[r.id,r.summary.cover?Number(r.summary.cover):null]));
  return diversify(approved.map(r=>fromRow(r,now,approved)),viewer,seed,now,standard).slice(0,20)
    .map(({item})=>({id:item.id,cover:covers.get(item.id)}));
}
export async function benchmark(key,folder,{economy=false}={}){
  const samples=inputs(key),metrics=[],lists=[];
  const model=economy?undefined:encoder(metrics);
  const stats={seed,catalogSize:catalog.size,languageVersion,preprocess,model:model?.version??null,syntheticVotes:0,
    testSamples:samples.length,window:standard.pool,weights:standard.weights,diversity:standard.diversity,
    sampled:0,bytes:0,attempted:0,skippedPromotion:0,ranked:{}};
  try{
    for(const row of samples){
      const restricted=language(row.body).spam>=.5;
      if(restricted)stats.skippedPromotion++;
      const indices=restricted?[]:sampleIndices(row.photos.length,5);
      const entries=indices.map(i=>{
        const name=row.photos[i],checksum=key.images[name];
        if(!/^[a-f0-9]{64}$/.test(checksum))throw Error('missing checksum');
        return {id:String(i+1),checksum,load:async()=>{
          const bytes=await readFile(join(folder,name));
          if(hash(bytes)!==checksum)throw Error('review image changed');
          return bytes;
        }};
      });
      row.assets=entries.map(x=>x.checksum);
      const result=await analysePhotos(entries,[],model);
      if(result.partial)throw Error('incomplete local model run, use --economy to report A only');
      row.frames=result.results;
      stats.sampled+=entries.length;stats.bytes+=result.bytes;stats.attempted+=result.attempted;
    }
  }finally{if(model)await model.close()}
  for(const kind of ['post','guide']){
    const pool=samples.filter(r=>r.kind===kind);
    const modes=[...(kind==='post'?['M12']:[]),'A',...economy?[]:['B','B_noCaption','B_noImages']];
    for(let i=0;i<pool.length;i+=standard.pool){
      const rows=pool.slice(i,i+standard.pool),now=rows.at(-1).createdAt;
      const ids=new Map(rows.map(x=>[x.id,x.anonymous]));
      const locked=new Set(rows.filter(x=>x.locked && x.photos.length).map(x=>x.id));
      const eligible=[...ids.values()];
      for(const mode of modes){
        const items=order(rows,mode,now).map(({id,cover})=>({id:ids.get(id),cover:locked.has(id)?1:cover}));
        const scope=kind+'s';
        lists.push({id:'batch_'+i,scope,surface:'home',mode,eligible,items});
        const group=stats.ranked[mode+'|'+scope]??={lists:0,slots:0,full:0};
        group.lists++;group.slots+=items.length;group.full+=Number(items.length===20);
      }
    }
  }
  return {lists,stats};
}
export async function run(folder,name,economy){
  if(!/^[A-Za-z0-9_-]{1,64}$/.test(name))throw Error('invalid run name');
  const key=JSON.parse(await readFile(join(folder,'private','key.json'),'utf8'));
  const target=join(folder,'private',name);
  await mkdir(target,{mode:0o700});
  const {lists,stats}=await benchmark(key,join(folder,'blind','images'),{economy});
  await save(join(target,'rankings.json'),lists);
  await save(join(target,'run.json'),{...stats,corpusHash:key.corpusHash});
  return stats;
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  const [folder,name,flag,...rest]=process.argv.slice(2);
  if(!folder||!name||rest.length||(flag && flag!=='--economy'))throw Error('benchmark.mjs folder run-name [--economy]');
  console.log(await run(folder,name,flag==='--economy'));
}
