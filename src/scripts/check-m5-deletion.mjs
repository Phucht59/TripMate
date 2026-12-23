// Exercise the existing operator only on the dedicated, unshared tenth
// synthetic actor. No credentials, receipt or user data go into the report.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {getFirebaseAdmin,usesFirebaseEmulators} from '../services/api/lib/firebase-admin.mjs';
export async function checkOperator({p,c,value,headers,btn,cleanShot}){
  assert(usesFirebaseEmulators());
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:19829');
  const uid='beta2-demo-ux10',handle='demo-ux10';
  const {auth,db}=getFirebaseAdmin();
  assert.equal((await auth.getUser(uid)).email,'ux10@tripmate.example.test');
  const request=db.doc('accountDeletionRequests/'+uid);
  const account=db.doc('beta2Accounts/'+uid),profile=db.doc('beta2Profiles/'+handle),member=db.doc('members/'+uid);
  const status=db.doc('beta2DeletionStatus/'+value);
  assert((await request.get()).get('receiptId')===value);
  assert.equal((await account.get()).get('handle'),handle);
  assert.equal((await profile.get()).get('uid'),uid);
  assert.equal((await account.collection('trips').get()).size,0);
  assert.equal((await account.collection('threads').get()).size,0);
  const check=async(label,shot)=>{
    const area=p.locator('.tm-privacy-receipt');
    await area.locator('input').fill(value);
    await btn('Kiểm tra yêu cầu').click();
    await area.getByText(label,{exact:true}).waitFor();await cleanShot(shot);
  };
  const run=(action,success=true)=>{
    const args=['--experimental-strip-types','services/api/privacy-operator.ts',action,uid];
    if(action==='complete')args.push('t23-local-fixture');
    const result=spawnSync(process.execPath,args,{timeout:15000,encoding:'utf8',windowsHide:true});
    assert.equal(result.status,success?0:1,'Privacy operator '+action);
    if(!success)assert.match(result.stderr,/account still exists/);
  };
  const read=async()=>{
    const code=(await p.request.get('/v1/account/export?group=profile',{headers})).status();
    return code;
  };
  assert.equal(await read(),200);
  run('begin');run('begin');assert.equal(await read(),403);
  await check('Đang xử lý','processing');
  run('complete',false);assert.equal((await status.get()).get('status'),'processing');
  await auth.revokeRefreshTokens(uid);
  assert.equal(await read(),401);
  // The only scope here is a newly seeded test actor with no shared records.
  // Shared retention, provider erasure and production approval are separate.
  await auth.deleteUser(uid);
  await db.recursiveDelete(account);
  const batch=db.batch();batch.delete(profile);batch.delete(member);await batch.commit();
  const remaining=await db.getAll(account,profile,member);
  assert(remaining.every(row=>!row.exists));
  assert.equal((await account.listCollections()).length,0);
  run('complete');run('complete');
  assert.equal((await status.get()).get('status'),'completed');
  await check('Đã hoàn tất','completed');
  c.deletion={actor:'synthetic',sharedRecords:false,pendingRead:403,revoked:401,
    prematureRejected:true,accountRemoved:true,profileRemoved:true,authRemoved:true,
    processingAndCompletionIdempotent:true,signedOutReceipt:'completed'};
}
