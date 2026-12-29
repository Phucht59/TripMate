import assert from 'node:assert/strict';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../services/api/lib/firebase-admin.mjs';

// Attach only in the ephemeral Hono process. Record aggregate RPC counts, never contents.
function excludesAuthor(filter){
  const clause=filter?.fieldFilter;
  return (clause?.field?.fieldPath==='owner' && ['NOT_EQUAL','NOT_IN','GREATER_THAN','LESS_THAN'].includes(clause.op)) ||
    !!filter?.compositeFilter?.filters?.some(excludesAuthor);
}
export function installMeter({trackAuthors=false,trackRepeated=false,trackEmptyQueries=false,singleRangeBound}={}){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert(usesFirebaseEmulators());
  const {db}=getFirebaseAdmin();
  const {request,requestStream}=db;
  let row;
  const lookups=new Set();
  db.requestStream=async function(method,duplex,input,...args){
    const current=row,stream=await requestStream.call(this,method,duplex,input,...args);
    if(!current)return stream;
    current.keys+=input.documents?.length??0;
    // Compare operation counts only. Keep lookup keys in memory for this sample.
    if(trackRepeated)for(const key of input.documents??[]){
      if(lookups.has(key))current.repeatedKeys++;
      lookups.add(key);
    }
    const alternate=trackAuthors && method==='runQuery' && excludesAuthor(input.structuredQuery?.where);
    let waitingForFirst=trackEmptyQueries && method==='runQuery';
    if(method==='runQuery')current.queries++;
    if(singleRangeBound && method==='runQuery' && singleRangeBound(input.structuredQuery))current.boundedQueries++;
    // A completed query with no document still has a per-query minimum.
    // Track each stream independently, even when several clients overlap.
    if(waitingForFirst)current.emptyQueries++;
    if(alternate)current.otherAuthors.queries++;
    const emit=stream.emit;
    stream.emit=function(type,data,...rest){
      if(type==='data'){
        if(data?.document){
          current.results++;
          if(waitingForFirst){waitingForFirst=false;current.emptyQueries--}
        }
        if(alternate && data?.document)current.otherAuthors.results++;
        if(data?.found)current.found++;
        if(data?.missing)current.missing++;
      }
      return emit.call(this,type,data,...rest);
    };
    return stream;
  };
  db.request=async function(method,input,...args){
    const current=row,response=await request.call(this,method,input,...args);
    if(current && method==='commit')current.writes+=response.writeResults?.length??0;
    return response;
  };
  return {
    start(){lookups.clear();row={...(trackRepeated?{repeatedKeys:0}:{}),...(trackEmptyQueries?{emptyQueries:0}:{}),...(singleRangeBound?{boundedQueries:0}:{}),keys:0,queries:0,results:0,found:0,missing:0,writes:0,...(trackAuthors?{otherAuthors:{queries:0,results:0}}:{})};return row},
    end(){row=undefined;lookups.clear()},
    close(){db.requestStream=requestStream;db.request=request}
  };
}

export async function instrument(page){
  await page.addInitScript(()=>{
    window.timings=[];
    window.measureNext=(target,expected)=>{
      const item={target};window.timings.push(item);
      const capture=e=>{
        item.at=performance.now();
        item.type=e.type;
        requestAnimationFrame(()=>requestAnimationFrame(()=>{item.paint=Math.round(performance.now()-item.at)}));
        const observer=new MutationObserver(()=>{
          const node=document.querySelector(expected);
          if(!node?.getClientRects().length)return;
          observer.disconnect();
          item.dom=Math.round(performance.now()-item.at);
          requestAnimationFrame(()=>requestAnimationFrame(()=>{item.content=Math.round(performance.now()-item.at);
            item.motion=[...new Set(document.getAnimations().map(a=>a.effect.getTiming().duration).filter(d=>Number.isFinite(d) && d>0))]}));
        });
        observer.observe(document.body,{childList:true,subtree:true,attributes:true});
        setTimeout(()=>observer.disconnect(),6000);
      };
      window.addEventListener('click',capture,{once:true,capture:true});
    };
    window.finishMeasure=()=>{
      const item=window.timings.at(-1);
      const req=performance.getEntriesByType('resource').filter(e=>e.startTime>=item.at && e.name.includes('/v1/'));
      item.api=req.length;
      item.waterfall=req.map(e=>({kind:new URL(e.name).pathname.split('/')[2],start:Math.round(e.startTime-item.at),end:Math.round(e.responseEnd-item.at)}));
      item.lastResponse=req.length?Math.round(Math.max(...req.map(e=>e.responseEnd))-item.at):null;
      item.dataMs=req.length?Math.round(Math.max(...req.map(e=>e.responseEnd-e.startTime))):null;
      item.animationMs=Math.max(0,...document.getAnimations().map(a=>a.effect.getTiming().duration).filter(Number.isFinite));
      delete item.at;
      return item;
    };
  });
}
export async function measurePage(page){
  return page.evaluate(()=>{
    const entries=performance.getEntriesByType('resource').filter(r=>r.name.startsWith(location.origin));
    const shifts=(window.m0??[]).filter(e=>e[0]==='layout-shift' && !e[3]);
    return {requests:entries.length,api:entries.filter(r=>r.name.includes('/v1/')).length,
      transfer:entries.reduce((n,r)=>n+r.transferSize,0),
      images:entries.filter(r=>r.initiatorType==='img'||r.name.includes('/media/')).reduce((n,r)=>n+r.encodedBodySize,0),
      shiftSum:shifts.reduce((n,v)=>n+v[2],0),lcp:window.m0?.filter(e=>e[0]==='largest-contentful-paint').at(-1)?.[1]};
  });
}
