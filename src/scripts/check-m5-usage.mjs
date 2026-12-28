// Local workload counters, deliberately separate from production telemetry.
import assert from 'node:assert/strict';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../services/api/lib/firebase-admin.mjs';

export async function verifyUsage({p,f,c,login,cdp,wait}){
  assert(usesFirebaseEmulators() && process.env.GCLOUD_PROJECT==='demo-tripmate-foundation');
  const owner=await login(0),member=await login(1),viewer=await login(2);
  const {db}=getFirebaseAdmin();
  // Match demo feature gates, but run this API in-process without browser
  // background traffic. No payload, key, document path or token is recorded.
  for(const flag of ['MEMBER_PRECONDITIONS','TEAM_IDEAS','GROUP_ROUNDS','TWO_PARTY_FINANCE','RANKED_FEED','GUIDE_REMIX','GROUP_ALBUM','PLACE_OFFERS','QUESTION_PLACES','PROFILE_MAP','MANUAL_AGENDA','OFFLINE'])
    process.env['TRIPMATE_'+flag]='on';
  const {createAuthority}=await import('../services/api/index.ts');
  const app=createAuthority();
  const {measure,rows,restore}=watchRequests(db,app);
  c.rpc=rows;
  try{
    const trip='trips/'+f.tripId,ledger=trip+'/expenses';
    const page=await measure(owner,'community','community?mode=for-you');
    assert(page.items.length>0 && rows.at(-1).results>0);
    await measure(owner,'trips','trips');
    const detail=await measure(owner,'trip',trip);
    await measure(owner,'members-owner',trip+'/members');
    await measure(member,'members-companion',trip+'/members');
    const before=await measure(owner,'overview-owner',ledger+'/overview');
    await measure(viewer,'overview-denied',ledger+'/overview',undefined,404);
    const data={operationId:crypto.randomUUID().replaceAll('-','').slice(0,20),
      baseRevision:detail.trip.revision,independentPrivate:true,originalAmount:125000,
      currency:'VND',category:'Ăn uống',visibility:'private',note:'Cà phê',splitWith:[]};
    const one=await measure(member,'private',ledger,data);
    assert(rows.at(-1).writes>0);
    const again=await measure(member,'replay',ledger,data);
    assert.deepEqual(one,again);assert.equal(rows.at(-1).writes,0);
    const after=await measure(owner,'overview-after',ledger+'/overview');
    assert.deepEqual(after.privateActual,before.privateActual);
    assert.deepEqual(after.sharedActual,before.sharedActual);
  }finally{restore()}
  await trackListeners({p,f,c,cdp,wait});
}

async function trackListeners({p,f,c,cdp,wait}){
  const current=new Set();
  const totals=c.listeners={adds:0,removes:0,peak:0,after:[]};
  let bytes=0,objects=0;
  const pending=new Set();
  cdp.on('Network.requestWillBeSent',({request})=>{
    if(!request.url.includes('Firestore/Listen/channel'))return;
    for(const [name,raw] of new URLSearchParams(request.postData??'')){
      if(!name.endsWith('__data__'))continue;
      const msg=JSON.parse(raw),target=msg.addTarget;
      if(target?.documents?.documents?.some(s=>s.endsWith('/beta2Trips/'+f.tripId))){
        current.add(target.targetId);
        totals.adds++;
        totals.peak=Math.max(totals.peak,current.size);
      }
      if(msg.removeTarget && current.delete(msg.removeTarget))totals.removes++;
    }
  });
  cdp.on('Network.responseReceived',({requestId,response})=>{
    if(response.mimeType.startsWith('image/') && response.status===200)pending.add(requestId);
  });
  cdp.on('Network.loadingFinished',({requestId,encodedDataLength})=>{
    if(pending.delete(requestId)){objects++;bytes+=encodedDataLength}
  });
  const link=url=>p.locator('a[href="'+url+'"]:visible').first();
  for(let i=0;i<3;i++){
    await link('/trips/'+f.tripId+'/members').click();
    await p.waitForURL('**/members');await wait(1500);
    console.log('B02 listeners',totals.adds,totals.removes,current.size);
    assert.equal(current.size,1);
    // On the owner's hub the entry may also open the invite dialog.
    const invite=p.getByRole('dialog',{name:'Mời bạn đồng hành'});
    if(await invite.isVisible()){
      await p.keyboard.press('Escape');await invite.waitFor({state:'hidden'});
    }
    await link('/trips').click();await p.waitForURL('**/trips');await wait(850);
    totals.after.push(current.size);
    assert.equal(current.size,0);
  }
  assert.equal(totals.peak,1);assert.equal(totals.removes,totals.adds);
  await link('/community').click();await p.waitForURL('**/community');await wait(1600);
  await link('/explore').click();await p.waitForURL('**/explore');await wait(1800);
  c.images={objects,bytes};
  assert(objects>0 && bytes>0);
}

export function watchRequests(db,app){
  const stream=db.requestStream,unary=db.request;
  let active;
  const rows=[];
  db.requestStream=async function(method,duplex,input,...rest){
    const stats=active;if(stats){
      stats.streams++;
      stats.refs+=input.documents?.length??0;
      if(method==='runQuery')stats.queries++;
    }
    const response=await stream.call(this,method,duplex,input,...rest);
    const emit=response.emit;
    response.emit=function(type,value,...other){
      if(type==='data' && stats){
        if(value?.document)stats.results++;
        if(value?.found)stats.found++;
      }
      return emit.call(this,type,value,...other);
    };
    return response;
  };
  db.request=function(method,input,...rest){
    if(active && method==='commit')active.writes+=input.writes?.length??0;
    return unary.call(this,method,input,...rest);
  };
  const measure=async (actor,name,path,body,expected=200,expectedWrites=0)=>{
    const row=active={name,streams:0,refs:0,found:0,queries:0,results:0,writes:0};
    const result=await app.request('/v1/'+path,{method:body?'POST':'GET',
      headers:{...actor.headers,'content-type':'application/json'},body:body&&JSON.stringify(body)});
    active=undefined;
    assert.equal(result.status,expected,name+' status '+result.status);
    const json=await result.text();
    row.status=result.status;row.bytes=Buffer.byteLength(json);rows.push(row);
    console.log('B02',name,row.refs,row.results,row.writes);
    assert(row.refs>0 && row.found>0 && row.found<=row.refs);
    if(!body)assert.equal(row.writes,expectedWrites,name+' write count');
    return JSON.parse(json);
  };
  return {measure,rows,restore(){db.requestStream=stream;db.request=unary}};
}
