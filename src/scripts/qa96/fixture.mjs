import assert from 'node:assert/strict'
export const clock='2026-12-31T08:00:00+07:00'
export const names={lake:'Hồ Xuân Hương',from:'Cà phê Tùng',to:'Thủy Tạ'}
export async function generate(lab,seed,options={}){
 assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830')
 assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation')
 const {db,f,auth,hash}=lab
 const ownerUid=(await auth.getUserByEmail(f.accounts[0])).uid
 const id=hash('fixture/qa96/'+seed).slice(0,32)
 const root=db.doc('beta2Trips/'+id)
 const date=options.start??'2027-01-02'
 const trip={id,ownerUid,title:'Cuối tuần bên hồ',destination:'Đà Lạt',timezone:'Asia/Ho_Chi_Minh',revision:1,state:'OPEN',startDate:date,endDate:'2027-01-03',...options.trip}
 const stop=(title,placeId,time)=>({title,id:hash(seed+placeId).slice(0,32),placeId,date,time,dayIndex:null,sharedNote:'',visit:{minutes:60}})
 const activities=[{...stop(names.lake,'da-lat','08:00'),...options.first},{...stop(names.from,'vn-ca-phe-tung','09:15'),...options.second},...options.extra??[]]
 const plan=root.collection('plans').doc('current')
 const projection=root.collection('projections').doc('current')
 const {ownerUid:omitted,...publicTrip}=trip
 const batch=db.batch()
 batch.create(root,trip)
 batch.create(plan,{activities,revision:1})
 batch.create(projection,{trip:publicTrip,revision:1,activities:activities.map(({sharedNote,...item})=>item)})
 const users=[ownerUid]
 for(const [i,role] of [[1,'COMPANION'],[2,'VIEWER']]){
  const uid=(await auth.getUserByEmail(f.accounts[i])).uid
  users.push(uid)
  batch.create(root.collection('grants').doc(uid),{role,state:'ACTIVE',expiresAt:null,epoch:0,inviteId:hash(id+role).slice(0,32)})
 }
 await batch.commit()
 return {trip,id,root,users,plan,projection,url:'/trips/'+id+'/planner',read:async()=>(await plan.get()).data()}
}
export async function mockMap(p){
 // Synthetic Photon response. Intercepted before the network.
 await p.route('https://photon.komoot.io/api/**',route=>route.fulfill({json:{features:[
  {geometry:{coordinates:[108.442085,11.940009]},properties:{name:'Nhà hàng Thủy Tạ',street:'Đường Yersin',city:'Đà Lạt',country:'Việt Nam'}},
  {geometry:{coordinates:[105.9,21.1]},properties:{name:'Nhà hàng Thủy Tạ',city:'Hà Nội',country:'Việt Nam'}}
 ]}}))
}
