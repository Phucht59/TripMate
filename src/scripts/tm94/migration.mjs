import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../../services/api/lib/firebase-admin.mjs';
import {migratePlaces} from './migrate.mjs';
import {call} from '../m6-pilot.mjs';
import {key,ownerOf,newPlan,joinPlan} from './trip-fixture.mjs';
const {FieldValue}=createRequire(new URL('../../services/api/package.json',import.meta.url))('firebase-admin/firestore');

export async function run({p,login,record}){
 assert.ok(usesFirebaseEmulators() && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation');
 const {db}=getFirebaseAdmin();
 const owner=await ownerOf(p);
 await call(owner,'/v1/saved/place/da-lat',{enabled:true},'PUT');
 const {trip,read,id}=await newPlan(owner,{savedPlaceIds:['da-lat']});
 const member=await joinPlan(owner,login,trip,1,'COMPANION'),other=await login(3);
 try{
  const ledger=trip+'/expenses';
  const add=async(visibility,originalAmount)=>call(owner,ledger,{operationId:key(),visibility,currency:'VND',baseRevision:(await read()).trip.revision,originalAmount,category:'Ăn uống',note:'',splitWith:[]});
  await add('shared',120001);await add('private',35000);
  const before=(await call(member,ledger+'/overview')).sharedActual;
  assert.equal(before.VND,120001);
  const plan=db.doc('beta2Trips/'+id+'/plans/current');
  await migratePlaces(db);
  const expected=(await plan.get()).data();
  assert.deepEqual(expected.placeIds,['da-lat']);
  const original=(await read(member)).trip;
  const refs=Array.from({length:81},(_,i)=>db.doc('beta2Trips/zz-fixture-'+String(i).padStart(3,'0')+'/plans/current'));
  const batch=db.batch();
  for(const ref of refs)batch.create(ref,{activities:[{placeId:'da-lat'},{placeId:'da-lat'},{placeId:null}],revision:2});
  batch.update(plan,{placeIds:FieldValue.delete()});
  const outside=db.doc('tm94Tests/foreign/plans/current');
  batch.create(outside,{legacy:true});
  await batch.commit();
  const check=async()=>{
    assert.deepEqual((await read(member)).trip,original);
    assert.deepEqual((await call(member,ledger+'/overview')).sharedActual,before);
    const personal=actor=>call(actor,ledger+'?visibility=private');
    assert.equal((await personal(owner)).items.length,1);
    assert.equal((await personal(member)).items.length,0);
    await call(other,trip,undefined,'GET',404);
    await call(other,ledger+'/overview',undefined,'GET',404);
  };
  await check();
  let first;
  await assert.rejects(migratePlaces(db,{afterCheckpoint:result=>{first=result;throw Error('Stopped for recovery test')}}),/Stopped for recovery test/);
  const bookmark=db.doc('tm94Migrations/placeIdsV1');
  assert.ok((await bookmark.get()).get('after'));
  // A new writer has updated the last row while the scan was suspended.
  await refs.at(-1).update({placeIds:['ha-long'],activities:[{placeId:'ha-long'}],revision:3});
  const resumed=await migratePlaces(db);
  assert.ok(resumed.resumed);assert.equal(first.updated+resumed.updated,81);
  assert.equal((await bookmark.get()).exists,false);
  assert.deepEqual((await plan.get()).data(),expected);
  assert.deepEqual((await outside.get()).data(),{legacy:true});
  for(const [i,doc] of (await db.getAll(...refs)).entries()){
    assert.deepEqual(doc.get('placeIds'),[i===80?'ha-long':'da-lat']);
    assert.equal(doc.get('revision'),i===80?3:2);
  }
  const repeat=await migratePlaces(db);
  assert.equal(repeat.updated,0);await check();
  // Simulate rollback of only this test trip on the isolated copy and roll forward again.
  await plan.update({placeIds:FieldValue.delete()});await check();
  assert.equal((await migratePlaces(db)).updated,1);await check();
  assert.deepEqual((await plan.get()).data(),expected);
  await record({id:'M7',first,resumed,repeat,updatedTotal:81,concurrentEditPreserved:true,foreignRowsChanged:0,sharedVND:before.VND,privateRowsByActor:[1,0],planDenied:404,ledgerDenied:404,rollback:true,rollForward:true});
 }finally{await member.tab.context().close();await other.tab.context().close()}
}
