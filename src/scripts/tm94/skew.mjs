import assert from 'node:assert/strict';
import {fixtures} from '../disc/supply-v2.mjs';
import {getFirebaseAdmin} from '../../services/api/lib/firebase-admin.mjs';
import {serve,invalidate,fromRow} from '../../services/api/src/disc/feed.ts';
import {diversify,standard} from '../../services/api/src/disc/rank.ts';
import {itemRef,sourceRef} from '../../services/api/src/disc/outbox.ts';
import {analyse} from '../../services/api/src/disc/evidence.ts';
const max=(items,attr)=>Math.max(0,...items.map(i=>items.filter(o=>o[attr]===i[attr]).length));
export async function run({record}){
 const {db}=getFirebaseAdmin();
 const supply=await fixtures(db),single=supply[0].owner,now=Date.now();
 const batch=db.batch(),dominant=[];
 for(const [i,row] of supply.slice(0,40).entries()){
   const id='cafe-skew-'+i,place='da-lat';
   const body='[Mô phỏng] Đà Lạt · Cà phê bên hồ lúc 8h, nên đặt bàn trước khi đi nhóm. Góc số '+i;
   const summary=analyse({kind:'post',body,places:[place],photos:[]});
   const copy={...(await itemRef(db,'post',row.id).get()).data(),owner:single,id,place,createdAt:now-i,rank:95,summary,
    fingerprint:'table-'+Math.floor(i/2),generation:crypto.randomUUID()};
   delete copy.textSketch;
   assert.ok(['eligible','testing','recommended','featured'].includes(summary.state),summary.state);
   batch.create(sourceRef(db,'post',id),{uid:single,body,kind:'status',visibility:'public',placeIds:[place],mediaIds:[],heartCount:0,commentCount:0,createdAt:now-i,distribute:true});
   batch.create(itemRef(db,'post',id),copy);dominant.push(fromRow(copy,now));
 }
 await batch.commit();invalidate(db);
 const rest=(await db.getAll(...supply.map(r=>itemRef(db,'post',r.id)))).map(d=>fromRow(d.data(),now));
 const settings={personalized:false,hidden:[],prefer:[],less:[],authors:[],dismissed:[]};
 const mix=(items,profile=settings)=>diversify(items,profile,'mix',now,standard).map(r=>r.item);
 const short=mix(dominant),hidden=mix(dominant,{...settings,authors:[single]});
 assert.equal(short.length,20);assert.equal(new Set(short.map(x=>x.fingerprint)).size,20);assert.equal(hidden.length,0);
 const newcomer={...rest[1],id:'new-author',author:'new-reviewer',newcomer:true,quality:94};
 const page=mix([...dominant,...rest,newcomer]).slice(0,20);
 await record({case:'skew',sources:94,oneOwner:40,exactDuplicates:20,uniqueWhenShort:short.length,blocked:hidden.length,
   first:page.length,mostByOne:max(page,'author'),mostAtOnePlace:max(page,'place'),newcomerAt:page.indexOf(newcomer)+1});
 assert.equal(page.length,20);assert.ok(max(page,'author')<=4);assert.ok(page.includes(newcomer));
 const similar=[{...newcomer,hash:'2222222222222222',featured:true},{...rest[0],hash:'2222222222222223',quality:80}];
 const spaced=mix([...similar,...rest.slice(1,16)]);
 const gap=Math.abs(spaced.indexOf(similar[0])-spaced.indexOf(similar[1]));
 await record({case:'one bit difference',spacing:gap});assert.ok(gap>1);
 const read=()=>serve(db,'beta2-demo-owner',{session:'qa-composition-skew'});
 const first=await read(),posts=first.items.filter(x=>x.kind==='post');
 assert.equal(first.items.length,20);assert.ok(posts.length>=2);
 const denied=posts.slice(0,2).map(x=>x.id);
 await sourceRef(db,'post',denied[0]).update({visibility:'private'});
 await sourceRef(db,'post',denied[1]).delete();
 const again=await read();assert.ok(!again.items.some(x=>denied.includes(x.id)));
 await record({case:'projection retained, source rights changed',initial:first.items.length,posts:posts.length,changed:denied.length,remaining:again.items.length,leaks:0});
}
