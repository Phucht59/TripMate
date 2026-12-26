import assert from 'node:assert/strict';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../../services/api/lib/firebase-admin.mjs';
import {call} from '../m6-pilot.mjs';
import {supply} from '../disc/supply-v2.mjs';
export async function run(ctx){
 const {p,record,shot}=ctx;
 assert.ok(usesFirebaseEmulators());
 const {db}=getFirebaseAdmin();
 const report={},firsts=[],seen=new Set();
 const inspectPage=async({i,items,res,reader,start,grid,stats})=>{
   const url=new URL(res.url());
   const state=()=>p.evaluate(()=>({y:Math.round(window.scrollY),ids:Array.from(document.querySelectorAll('.tm-moment')).map(t=>t.dataset.result)}));
   const before=await state();
   const repeat=await call(reader,url.pathname+url.search);
   const ids=items.map(x=>x.id);
   assert.deepEqual(repeat.items.map(x=>x.id),ids);
   const after=await state();
   assert.deepEqual(after.ids,before.ids);
   const cards=[];
   for(const [n,entry] of items.entries()){
     const {kind,id,topic,value}=entry;
     const tile=grid.nth(n+start);
     const link=tile.locator('a').first();
     const target=new URL(await link.getAttribute('href'),res.url());
     const note=value.match?.id;
     if(kind==='place'){
       assert.equal(target.pathname,'/places/'+value.id);
       assert.equal(target.searchParams.get('note'),note??null);
     }else if(kind==='guide')assert.equal(target.pathname,'/guides/'+value.id);
     else{
       assert.equal(value.visibility,'public');assert.ok(!value.groupId);
       assert.ok(target.pathname==='/posts/'+value.id || target.searchParams.get('post')===value.id);
     }
     const img=stats.cards[n].image;
     cards.push({id,kind,topic,author:value.author?.handle??'editorial',place:stats.cards[n].place??value.destination,
       image:img??value.mediaIds?.[0]??null,
       destination:target.pathname,note,post:target.searchParams.get('post')??undefined});
   }
   const overlaps=ids.filter(id=>seen.has(id));
   await record({id:'TM-028/029',round:i,cards,repeatSame:true,cursor:url.searchParams.has('cursor'),scrollDelta:Math.abs(after.y-before.y),newIds:ids.length-overlaps.length,
     maxPlace:stats.maxPlace,maxAuthor:stats.maxAuthor,topics:stats.topics,places:stats.places,types:stats.sources,adjacent:stats.adjacent.length});
   if(i===1)assert.equal(overlaps.length,0);
   if(i>=2)assert.ok(!firsts.includes(ids[0]));
   firsts.push(ids[0]);ids.forEach(id=>seen.add(id));
 };
 try{
  await supply({...ctx,report,db,shot:name=>shot(p,name),inspectPage});
  const {eligible,community,authors,places,topics,back,bread,pages}=report.supply;
  await record({id:'TM-028/029/033',eligible,community,authors,places,topics,seen:pages.map(x=>x.seen.length),returnShift:back.shift,returnFocus:back.focus,revoked:bread.revoked,incidental:report.supply.incidental});
 }catch(e){await shot(p,'failure');throw e}
}
