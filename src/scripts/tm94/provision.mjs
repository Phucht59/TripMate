import {sampleStudy} from './insight-fixture.mjs';
import {incidentFixtures} from './ops-fixtures.mjs';
import {migratePlaces} from './migrate.mjs';
import {digest} from '../../services/api/src/digest.ts';
import assert from 'node:assert/strict';
import {usesFirebaseEmulators,getFirebaseAdmin} from '../../services/api/lib/firebase-admin.mjs';
import {staffIdentity} from '@tripmate/api-contract/admin';

export async function provision(f){
  assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation');
  assert.ok(usesFirebaseEmulators() && process.env.TRIPMATE_ADMIN==='on');
  const {db,auth}=getFirebaseAdmin();
  await migratePlaces(db);
  const publisher='tm94-editorial';
  const profile={handle:'ban-bien-tap-thu',displayName:'Biên tập thử',tastes:[]};
  if(!(await db.doc('members/'+publisher).get()).exists)await db.batch()
    .create(db.doc('members/'+publisher),{enabled:true,status:'active',profileId:profile.handle})
    .create(db.doc('beta2Accounts/'+publisher),profile)
    .create(db.doc('beta2Profiles/'+profile.handle),{...profile,uid:publisher}).commit();
  const staff=['support','moderation','places','analysis','operations','review','access'];
  for(const [i,role] of staff.entries()){
    const id='beta2-demo-ux'+(4+i);
    const account=await auth.getUser(id);
    assert.equal(account.uid,id);
    const doc=staffIdentity.parse({id,enabled:true,version:1,roles:[role],regions:role==='support'?['north']:['VN']});
    const ref=db.collection('adminStaff').doc(id);
    await db.runTransaction(async tx=>{
      if((await tx.get(ref)).exists)return;
      tx.create(ref,{...doc,enrollUntil:Date.now()+15*60_000});
      tx.create(db.collection('adminAudit').doc(),{action:'provision',at:Date.now(),actor:'local-fixture',
        roles:[],reason:'isolated-qa',target:id,version:1,after:role,outcome:'allowed',correlationId:'fixture-'+role});
    });
  }
  for(const [index,region] of [[0,'south'],[1,'north']]){
    const {uid}=await auth.getUserByEmail(f.accounts[index]);
    const scope=db.doc('adminSupportScopes/'+uid);
    if(!(await scope.get()).exists)await scope.create({region});
  }
  const subject=db.doc('adminSupportSubjects/HT-01');
  if(!(await subject.get()).exists)await subject.create({uid:(await auth.getUserByEmail(f.accounts[0])).uid});
  const sample=db.doc('adminPrivacy/DL-01');
  if(!(await sample.get()).exists)await sample.create({purpose:'export',createdAt:Date.now()-3600000,deadline:Date.now()-2700000,
    verification:'session',uid:'sample-closed'});
  const study=db.doc('adminStudies/current');
  if(!(await study.get()).exists)await study.create(sampleStudy());
  const incidents=await incidentFixtures();
  const cases=[
    ['VH-03','incident','north','P1','Hôm nay · Nút chuẩn bị bị lặp','TM-076'],
    ['VH-04','incident','central','P1','Khám phá · Lỗi tải tùy chọn','TM-034'],
    ['BC-17','report','north','P1','Ảnh chưa có sự đồng ý','photo-17'],
    ['DD-42','pin','south','P2','Phân biệt ghim giữa hồ và bến vào','da-lat'],
    ['KP-09','ranking','central','P2','Cẩm nang chưa đủ điều kiện phân phối','KP09-'],
    ['HT-01','user','south','P2','Yêu cầu kiểm tra trạng thái tài khoản','user-01'],
    ['DL-01','privacy','north','P1','Kiểm tra tiến độ yêu cầu dữ liệu','privacy-01'],
  ];
  const route=db.doc('adminReportRoutes/'+digest(['post',f.photoPostId,'']));
  if(!(await route.get()).exists)await route.create({reserved:'BC-17',appealId:'BC-18',region:'north'});
  const atlas=db.doc('adminAtlas/current');
  if(!(await atlas.get()).exists)await atlas.create({entries:{'da-lat':{revision:0,facts:{},needsCheck:true}}});
  const now=Date.now();
  for(const [i,[id,kind,region,priority,title,target]] of cases.entries()){
    if(id==='BC-17')continue;
    const ref=db.collection('adminCases').doc(id);
    await db.runTransaction(async tx=>{
      if((await tx.get(ref)).exists)return;
      if(incidents[id])tx.create(db.doc('adminIncidentEvidence/'+id),incidents[id]);
      tx.create(ref,{id,kind,region,priority,title,target,...(id==='KP-09' && {sourceAudit:true}),...(id==='DD-42' && {issue:'incorrect'}),version:1,state:'received',closed:false,
        assignee:null,evidence:[],dueAt:now+(i-1)*3600000+120000,updatedAt:now});
      tx.create(ref.collection('history').doc('1'),{version:1,at:now,action:'receive'});
    });
  }
  return db;
}
