import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build,preview} from 'vite';
import {chromium} from 'playwright-core';

const env=process.env,stage=process.argv[2],out=env.TRIPMATE_RECOVERY_RUN;
assert(['old','new','rollback','forward'].includes(stage));
assert.match(out,/^\.local\/t26-[a-f0-9]{32}$/);
assert.equal(env.TRIPMATE_RUN_KIND,'canonical-ephemeral');
assert.equal(env.GCLOUD_PROJECT,'demo-tripmate-foundation');
assert.equal(env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
assert.equal(env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
const old=['old','rollback'].includes(stage);
const home=resolve(old?'.local/m5-4149b3fd':'.');
const local=path=>import(pathToFileURL(resolve(home,path)).href);
const flag=old?'off':'on';
Object.assign(env,{HOST:'127.0.0.1',PORT:'8787',TRIPMATE_AUTH_ORIGINS:'http://127.0.0.1:4173',
  VITE_API_BASE_URL:'',VITE_FIREBASE_PROJECT_ID:env.GCLOUD_PROJECT,VITE_FIREBASE_AUTH_EMULATOR_URL:'same-origin',
  VITE_FIRESTORE_EMULATOR_PORT:'19830', VITE_FIREBASE_API_KEY:'local-emulator',VITE_FIREBASE_APP_ID:'demo-local',
  VITE_FIREBASE_AUTH_DOMAIN:'127.0.0.1',TRIPMATE_TWO_PARTY_FINANCE:flag,TRIPMATE_STOP_PRIORITY:flag,TRIPMATE_TODAY_INDEX:flag,TRIPMATE_GUIDE_REMIX:flag});
const pfx=Buffer.from(env.TRIPMATE_REVIEW_PFX,'base64');
delete env.TRIPMATE_REVIEW_PFX;
const file=path=>out+'/'+path;
const json=async name=>JSON.parse(await readFile(file(name+'.json'),'utf8'));
const write=async(name,value)=>writeFile(file(name+'.json'),JSON.stringify(value,null,2)+'\n');
const canonical=value=>Array.isArray(value)?value.map(canonical):value && typeof value==='object'?
  Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;
const digest=value=>createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
const {getFirebaseAdmin}=await local('services/api/lib/firebase-admin.mjs');
const {auth,db}=getFirebaseAdmin();
async function inventory(){
  const rows=[],counts={};
  const scan=async parent=>{
    for(const collection of await parent.listCollections()){
      const refs=await collection.listDocuments();
      for(let i=0;i<refs.length;i+=20){
        const docs=await db.getAll(...refs.slice(i,i+20));
        await Promise.all(docs.map(async doc=>{
          if(doc.exists){
            rows.push([doc.ref.path,doc.data()]);
            counts[collection.id]=(counts[collection.id]??0)+1;
          }
          await scan(doc.ref);
        }));
      }
    }
  };
  await scan(db);
  const accounts=await auth.listUsers(1000);
  assert(!accounts.pageToken);
  const identities=accounts.users.map(u=>[u.uid,u.email,u.emailVerified,u.disabled,u.customClaims??null]).sort();
  return {accounts:identities.length,identities:digest(identities),documents:rows.length,
    counts:canonical(counts),content:digest(rows.sort(([a],[b])=>a.localeCompare(b,'en')))};
}
// Rehearse moving a legacy, member-readable source to the server-only
// subcollection. This deliberately targets one seeded copy in the emulator.
async function checkAttribution(guideId,tab,headers){
  assert.equal(env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  const {createRequire}=await import('node:module');
  const {FieldValue}=createRequire(resolve(home,'services/api/server.ts'))('firebase-admin/firestore');
  const copies=await db.collection('beta2Trips').where('ownerUid','==','beta2-demo-companion').limit(10).get();
  const sample=copies.docs.find(d=>d.get('linkedGuide') || d.get('source')?.guideId===guideId);
  assert(sample,'Missing original guide copy');
  const root=sample.ref,privateRef=root.collection('copySource').doc('current');
  const link={guideId,version:1};
  const move=async dry=>db.runTransaction(async tx=>{
    const [main,pointer]=await tx.getAll(root,privateRef);
    assert.equal(main.get('ownerUid'),'beta2-demo-companion');
    if(main.get('linkedGuide')){
      assert.equal(main.get('source'),undefined);assert.deepEqual(pointer.data(),link);
      return 0;
    }
    assert.equal(main.get('source').guideId,guideId);
    assert.equal(main.get('source').version,1);assert(!pointer.exists);
    if(!dry){
      tx.create(privateRef,link);
      tx.update(root,{source:FieldValue.delete(),linkedGuide:true});
    }
    return 1;
  });
  const planned=await move(true);
  assert.equal(planned,stage==='forward'?0:1);
  if(stage==='new'){
    assert.equal(await move(false),1);
    assert.equal(await move(false),0);
  }
  const identity=await tab.request.post('http://127.0.0.1:19829/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=emulator-only',{
    data:{email:'companion@tripmate.example.test',password:env.TRIPMATE_AUDIT_EXISTING_PASSWORD,returnSecureToken:true}});
  assert.equal(identity.status(),200);
  const visitor={authorization:'Bearer '+(await identity.json()).idToken};
  const read=async()=>{
    const response=await tab.request.get('/v1/trips/'+root.id,{headers:visitor});
    assert.equal(response.status(),200);
    return response.json();
  };
  const before=await read();
  assert.equal(before.trip.source.guideId,guideId);
  const checked=await root.get();
  if(!old){
    assert.equal(checked.get('source'),undefined);
    assert.equal(checked.get('linkedGuide'),true);
    assert.equal((await privateRef.get()).get('guideId'),guideId);
  }
  const proof={planned,moved:stage==='new'?1:0,originalVersion:before.trip.source.version,
    visibleHeader:!!checked.get('source'),copiedStops:before.activities.length};
  // This destructive assertion is restricted to the final, disposable
  // post-restore emulator, after capturing both snapshots and screenshots.
  if(stage==='forward'){
    const remove=await tab.request.delete('/v1/guides/'+guideId,{headers});
    assert.equal(remove.status(),200);
    const after=await read();
    assert(!after.trip.source);
    assert.deepEqual(after.activities,before.activities);
    proof.withdrawnHidden=true;
  }
  return proof;
}
// Only synthetic pointers in the isolated T26 fixture. No general migration entry point.
async function checkDirectory(tripId){
  assert.equal(env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  const users=['beta2-demo-owner','beta2-demo-companion','beta2-demo-viewer'];
  const refs=users.map(uid=>db.doc('beta2Accounts/'+uid+'/trips/'+tripId));
  if(old){
    for(const row of await db.getAll(...refs))assert.deepEqual(row.data(),{id:tripId});
    return {indexed:0};
  }
  const {pointerForMember,writePointer,todayCandidates}=await local('services/api/src/today-index.ts');
  const {resolveTripAccess}=await local('services/api/src/trip-access.ts');
  const backfill=async dry=>db.runTransaction(async tx=>{
    const rows=await tx.getAll(...refs);
    const changes=[];
    for(const [i,uid] of users.entries()){
      assert.equal(rows[i].get('id'),tripId);
      const access=await resolveTripAccess(db,tx,uid,tripId);
      const pointer=await pointerForMember(db,tx,tripId,access?.role==='VIEWER'?undefined:access?.trip);
      if(rows[i].get('fromDay')!==pointer.fromDay || rows[i].get('throughDay')!==pointer.throughDay)changes.push({uid,pointer});
    }
    if(!dry)for(const {uid,pointer} of changes)writePointer(db,tx,tripId,uid,pointer);
    return changes.length;
  });
  const planned=await backfill(true);
  assert.equal(planned,stage==='new'?2:0);
  if(planned)assert.equal(await backfill(false),2);
  assert.equal(await backfill(false),0);
  const date=(await refs[0].get()).get('fromDay');
  assert(date);
  for(const [i,uid] of users.entries())assert.equal((await todayCandidates(db,uid,date)).includes(tripId),i<2);
  return {planned,indexed:2,viewer:0,repeatedWrites:0};
}

let browser;
async function run(){
  console.log('T26',stage,old?'4149b3fd':'candidate');
  if(stage==='old'){
    const seed=execFileSync(process.execPath,['--experimental-strip-types','scripts/seed-beta2-demo.mjs'],{cwd:home,encoding:'utf8'});
    const f=JSON.parse(seed.slice(seed.indexOf('{')));
    await write('fixture',{tripId:f.tripId,guideId:f.guideId});
  }else{
    const original=await json(stage==='forward'?'new':'old');
    const restored=await inventory();
    assert.deepEqual(restored,original.snapshot,'Backup verification failed before opening the client');
    console.log('T26 verified',restored.documents,restored.accounts);
  }
  const {tripId,guideId}=await json('fixture');
  await local('services/api/stage-vercel-workers.mjs');
  await local('services/api/server.ts');
  const root=resolve(home,'apps/web');
  const config={root,mode:'device-review',envDir:false,logLevel:'error',build:{outDir:resolve(out,old?'old-web':'new-web')}};
  if(stage==='old'||stage==='new')await build(config);
  await preview({...config,preview:{host:'127.0.0.1',port:4173,strictPort:true,cors:false,
    https:{pfx,passphrase:'',ALPNProtocols:['http/1.1']},proxy:{
      '^/v1/':{target:'http://127.0.0.1:8787',headers:{origin:'http://127.0.0.1:4173'}},
      '^/(identitytoolkit|securetoken)[.]googleapis[.]com/v1/':'http://127.0.0.1:19829'}}});
  browser=await chromium.launch({channel:'msedge',headless:true,args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
  const baseURL='https://127.0.0.1:4173';
  const tab=await browser.newPage({baseURL,ignoreHTTPSErrors:true,locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh',viewport:{width:1280,height:900}});
  tab.setDefaultTimeout(26000);
  const watch=tab.waitForRequest(r=>r.url().includes('/v1/trips') && !!r.headers().authorization);
  await tab.goto('/trips');
  await tab.locator('[name=email]').fill('owner@tripmate.example.test');
  await tab.locator('[name=password]').fill(env.TRIPMATE_AUDIT_EXISTING_PASSWORD);
  await tab.getByRole('button',{name:'Đăng nhập',exact:true}).click();
  const headers={authorization:(await watch).headers().authorization};
  const path='/trips/'+tripId,api='/v1'+path;
  const call=async(url,body)=>{
    const res=await tab.request.fetch(url,{headers,method:body?'POST':'GET',data:body});
    assert.equal(res.status(),200,stage+' '+url+' '+res.status());
    return res.json();
  };
  const read=()=>call(api);
  const overview=()=>call(api+'/expenses/overview');
  const initial=await read();
  const spending=await overview();
  assert.equal(spending.sharedActual.VND,3_200_000+480_000+320_000+220_000);
  assert.equal(initial.role,'OWNER');
  assert.equal(initial.activities.length,10);
  const lake=initial.activities.find(row=>row.id==='xuan-huong');
  assert.equal(lake.placeId,'da-lat');
  const link=path+'/planner?day='+lake.date;
  const revision=initial.trip.revision;
  if(stage==='new'){
    const {title,time,date,placeId,dayIndex,sharedNote}=lake;
    const patch={action:'save-stop',baseRevision:revision,operationId:'T26priority000000001',stopId:lake.id,fields:{
      title,time,date,placeId,dayIndex:dayIndex??null,sharedNote:sharedNote??'',priority:true
    },privateNote:'Nhắc mình mang áo khoác mỏng.'};
    await call(api+'/apply',patch);await call(api+'/apply',patch);
    const fresh=await read();
    assert.equal(fresh.trip.revision,revision+1);
    assert.equal(fresh.activities.find(row=>row.id===lake.id).priority,true);
    assert.deepEqual((await overview()).sharedActual,spending.sharedActual);
    await write('replay',patch);
  }
  if(stage==='forward'){
    await call(api+'/apply',await json('replay'));
    assert.equal((await read()).trip.revision,revision);
  }
  const plan=await read();
  assert.equal(!!plan.activities.find(row=>row.id===lake.id).priority,!old);
  await tab.goto(link);
  await tab.getByText('Tản bộ quanh hồ Xuân Hương',{exact:false}).first().waitFor();
  await tab.waitForTimeout(600);await tab.screenshot({path:file(stage+'-plan.png')});
  await tab.goto('/guides/'+guideId+'?version=1');
  await tab.getByRole('button',{name:'Tạo chuyến riêng',exact:true}).first().waitFor();
  await tab.waitForTimeout(400);await tab.screenshot({path:file(stage+'-guide.png')});
  const guide=await call('/v1/guides/'+guideId);
  const semantics={version:guide.version,sharedVnd:spending.sharedActual.VND,revision:plan.trip.revision,
    slots:plan.activities.map(row=>[row.id,row.date,row.time,row.placeId]),priority:!old};
  if(stage==='rollback'||stage==='forward')assert.deepEqual(semantics,(await json(old?'old':'new')).semantics);
  const directory=await checkDirectory(tripId);
  const restored=stage==='forward'?await inventory():undefined;
  const attribution=await checkAttribution(guideId,tab,headers);
  await browser.close();browser=undefined;
  const snapshot=restored??await inventory();
  await write(stage,{stage,client:old?'4149b3fd':'candidate',semantics,snapshot,attribution,directory,restored:stage!=='old',links:2});
  console.log('T26 complete',stage,snapshot.documents);
}
try{await run();process.exit(0)}
catch(error){
  console.error(error.stack?.split('\n').slice(0,11).join('\n'));
  await browser?.close();process.exit(1);
}
