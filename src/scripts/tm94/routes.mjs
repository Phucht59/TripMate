import assert from 'node:assert/strict';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../../services/api/lib/firebase-admin.mjs';
import {editorial} from '../../services/api/src/disc/feed.ts';
import {route} from '../disc/route-v2.mjs';
export async function run(ctx){
 assert.ok(usesFirebaseEmulators());const {db}=getFirebaseAdmin();
 const {p,record,shot}=ctx,report={};
 const inventory=()=>[...editorial({session:'tm94-route'}).entries()]
  .filter(([,v])=>v.match?.idea&&v.match?.revision)
  .map(([id,v])=>({id,place:v.id,topic:v.match.topic,source:!!v.match.source,
    checked:!!v.checkedAt,photo:v.match.photoSrc??null,attribution:!!v.photoCredit,unlocated:v.coordinates===null}));
 const first=inventory();
 const places=new Set(first.map(r=>r.place)),topics=new Set(first.map(r=>r.topic));
 assert.deepEqual(first,inventory());assert.equal(new Set(first.map(r=>r.id)).size,first.length);
 await record({id:'TM-028/029',inventory:first,places:places.size,topics:topics.size,distinct:first.length});
 assert.ok(first.length>=27 && places.size>=9 && topics.size>=6);
 assert.ok(first.every(row=>row.source&&row.checked&&row.unlocated&&(!row.photo||row.attribution)));
 try{
   await route({...ctx,db,report,shot:name=>shot(p,name)});
   await record({id:'TM-029',...report});
 }catch(e){await record({id:'route-progress',...report});await shot(p,'failure');throw e}
}
