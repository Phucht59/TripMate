import {watchRequests} from './check-m5-usage.mjs';
import assert from 'node:assert/strict';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../services/api/lib/firebase-admin.mjs';

export async function verifyDirectory({login,c,out,wait}){
  assert(usesFirebaseEmulators() && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation');
  const {db}=getFirebaseAdmin();
  const [owner,member]=await Promise.all([login(6),login(7)]);
  const a='beta2-demo-ux7',b='beta2-demo-ux8';
  const key=()=>crypto.randomUUID().replaceAll('-','').slice(0,20);
  const call=async({tab,headers},path,body,method=body?'POST':'GET',status=200)=>{
    const response=await tab.request.fetch('/v1/'+path,{headers,data:body,method});
    assert.equal(response.status(),status,method+' '+path+' '+response.status());
    return response.json();
  };
  const title='Nhóm đi hồ cuối năm';
  const date='2026-12-26',today='trips?today=2026-12-25';
  const {id}=await call(owner,'trips',{operationId:key(),title,destination:'Đà Lạt',timezone:'Asia/Ho_Chi_Minh',
    startDate:date,endDate:'2026-12-27',savedPlaceIds:[]});
  const trip='trips/'+id;
  const invite=await call(owner,trip+'/invites',{operationId:key(),handle:'demo-ux8',role:'COMPANION'});
  await call(member,'invites/'+invite.id+'/accept',{});
  const pointer=uid=>db.doc('beta2Accounts/'+uid+'/trips/'+id);
  const check=async(fromDay,throughDay)=>{
    for(const uid of [a,b])assert.deepEqual((await pointer(uid).get()).data(),{id,fromDay,throughDay});
  };
  await check(date,'2026-12-27');
  const write=async(from,size)=>{
    const batch=db.batch();
    for(let n=from;n<size;n++){
      const oldId='00000-'+String(n).padStart(4,'0');
      assert(oldId<id);
      const base={id:oldId,title:'Lần đi trước '+n,destination:'Huế',timezone:'Asia/Ho_Chi_Minh',
        startDate:'2025-03-10',endDate:'2025-03-11',revision:1,state:'OPEN'};
      const root=db.doc('beta2Trips/'+oldId);
      batch.create(root,{...base,ownerUid:a});
      batch.create(root.collection('plans').doc('current'),{revision:1,activities:[]});
      batch.create(root.collection('grants').doc(b),{role:'COMPANION',state:'ACTIVE',expiresAt:null});
      for(const uid of [a,b])batch.create(db.doc('beta2Accounts/'+uid+'/trips/'+oldId),
        {id:oldId,...(n%2 && {fromDay:base.startDate,throughDay:base.endDate})});
    }
    await batch.commit();
  };
  const sizes=c.history=[];
  let from=1;
  const tab=member.tab;
  await tab.clock.setFixedTime(new Date('2026-12-26T00:15:00+07:00'));
  const activity=tab.locator('.tm-today-header summary');
  for(const size of [2,20,100]){
    await write(from,size);from=size;
    const {createAuthority}=await import('../services/api/index.ts');
    const {measure,rows,restore}=watchRequests(db,createAuthority());
    try{
      for(const [who,actor] of [['owner',owner],['companion',member]]){
        // Count the one-time legacy backfill separately from routine Today reads.
        // The 20-row directory has a cursor too. The 100-row fixture
        // simulates a second pre-upgrade snapshot, with the first 19 dates
        // already repaired. Only reset this private emulator checkpoint.
        if(size>=20){
          const uid=who==='owner'?a:b;
          const progress=db.doc('beta2Accounts/'+uid+'/maintenance/trip-calendar-v1');
          if(size===100)await progress.delete();
          const repairs=size===20?[9]:[9,18,13];
          for(const [page,count] of repairs.entries()){
            const cold=await measure(actor,who+'-calendar-repair-'+page,today,undefined,200,count+1);
            assert(cold.items.some(entry=>entry.id===id));
          }
          assert.equal((await progress.get()).get('complete'),true);
          const repaired=await db.collection('beta2Accounts/'+uid+'/trips').get();
          assert.equal(repaired.size,size);
          for(const row of repaired.docs)if(row.id!==id){
            assert.deepEqual(row.data(),{id:row.id,fromDay:'2025-03-10',throughDay:'2025-03-11'});
          }
        }
        const original=await measure(actor,who+'-first','trips');
        if(size>20)await measure(actor,who+'-second','trips?cursor='+original.nextCursor);
        const direct=await measure(actor,who+'-current',today);
        assert(direct.items.some(entry=>entry.id===id));
        if(size===100){
          const [first,second,latest]=rows.slice(-3);
          assert.equal(latest.results,21);assert(latest.refs<first.refs+second.refs);
        }
      }
    }finally{restore()}
    const old=await call(member,'trips');
    const oldSecond=old.nextCursor?await call(member,'trips?cursor='+old.nextCursor):{items:[]};
    const oldMatch=[...old.items,...oldSecond.items].some(x=>x.id===id);
    assert.equal(oldMatch,size<=20);
    for(const actor of [owner,member]){
      const list=await call(actor,today);
      assert.equal(list.nextCursor,old.nextCursor);
      assert.equal(list.items.length,size===100?21:size);
      assert.equal(list.items.filter(x=>x.id===id).length,1);
      assert.equal(list.items.find(x=>x.id===id).role,actor===owner?'OWNER':'COMPANION');
      assert(!JSON.stringify(list).includes('throughDay'));
    }
    let requests=0;
    const track=r=>{if(new URL(r.url()).pathname==='/v1/trips')requests++};
    tab.on('request',track);
    await tab.goto('/today');
    await activity.filter({hasText:title}).waitFor();await tab.locator('[data-phase=active]').waitFor();
    await wait(450);tab.off('request',track);
    assert.equal(requests,1);
    await tab.screenshot({path:out+'today-'+size+'.png'});
    sizes.push({size,reads:rows,oldMatch,requests,items:size===100?21:size,calendar:'2026-12-26',utc:'2026-12-25'});
    console.log('X07',size,requests);
  }
  await tab.getByRole('button',{name:'Tải thêm chuyến đi'}).click();
  await activity.click();
  const oldTitle='Lần đi trước 30';
  await tab.locator('.tm-today-option').filter({hasText:oldTitle}).click();
  await activity.filter({hasText:oldTitle}).waitFor();
  await tab.reload();await activity.filter({hasText:oldTitle}).waitFor();
  await tab.screenshot({path:out+'preferred.png'});
  const move=async(startDate,endDate)=>{
    const baseRevision=(await call(owner,trip)).trip.revision;
    const data={baseRevision,operationId:key(),action:'dates',startDate,endDate};
    const result=await call(owner,trip+'/apply',data);
    assert.deepEqual(await call(owner,trip+'/apply',data),result);
  };
  await move('2026-10-01','2026-10-02');
  await check('2026-10-01','2026-10-02');
  const visible=async()=> (await call(member,today)).items.some(row=>row.id===id);
  assert(!await visible());
  await move('2026-12-20',null);
  await check('2026-12-20','2026-12-20');
  await call(owner,trip+'/apply',{baseRevision:(await call(owner,trip)).trip.revision,operationId:key(),
    action:'save-stop',stopId:'last-stop',fields:{title:'Gặp nhóm',date,time:'08:00',dayIndex:null,placeId:'da-lat',sharedNote:''},privateNote:''});
  await check('2026-12-20',date);assert(await visible());
  const role=async role=>{
    const grantVersion=(await call(owner,trip+'/members')).items.find(x=>x.uid===b).grantVersion;
    await call(owner,trip+'/members/'+b,{role,grantVersion},'PUT');
  };
  await role('VIEWER');assert.deepEqual((await pointer(b).get()).data(),{id});assert(!await visible());
  await role('EDITOR');await check('2026-12-20',date);assert(await visible());
  await role(null);assert.deepEqual((await pointer(b).get()).data(),{id});
  // Simulate a legacy, stale row. No date match may bypass authorization.
  await pointer(b).set({id,fromDay:'2026-12-20',throughDay:date});
  assert(!await visible());
  await call(member,trip,undefined,'GET',404);
  c.directory={oldPageRestored:true,datesReplayed:true,flexibleEnd:date,viewerExcluded:true,
    editorReindexed:true,staleRevokedExcluded:true,revokedDetail:404};
}
