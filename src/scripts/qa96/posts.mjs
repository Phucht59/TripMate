import assert from 'node:assert/strict'
// Only seeded local posts. Preserve their contents even on a failed assertion.
export async function posts(lab,options={}){
 assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:19830')
 assert.equal(process.env.GCLOUD_PROJECT,'demo-tripmate-foundation')
 const {db,hash,f}=lab
 const posts=db.collection('beta2Posts')
 const initial=(await posts.get()).docs
 const photo=initial.find(d=>d.id===f.photoPostId)
 assert(photo)
 const batch=db.batch()
 const ids=[],records=[]
 for(const d of initial)if(d!==photo)batch.update(d.ref,{withdrawn:true})
 const count=options.count??24
 for(let i=0;i<count;i++){
  const createdAt=Date.parse('2026-12-31T06:30:00+07:00')-60000*Math.floor(i/2)
  const id=i===0?photo.id:(9999999999999-createdAt)+'-'+hash('qa96/feed/'+i).slice(0,32)
  const uid=i%2?'beta2-demo-viewer':'beta2-demo-companion'
  const placeIds=[['vn-tam-coc'],['vn-ca-phe-tung','da-lat'],['hoi-an'],['ha-long'],['da-lat']][i%5]
  const body=['Chèo thuyền ở Tam Cốc','Cà phê Tùng và Hồ Xuân Hương','Dọc bờ sông Hoài','Sáng ở Hạ Long','Ven hồ Đà Lạt'][i%5]+' · nhật ký '+(i+1)
  const data={...photo.data(),uid,body,createdAt,placeIds,kind:i===0?'photo':'status',mediaIds:i===0?photo.data().mediaIds:[],visibility:'public'}
  if(i===0)batch.set(photo.ref,data)
  else batch.create(posts.doc(id),data)
  ids.push(id)
  records.push(data)
 }
 await batch.commit()
 return {ids,records,
  update:async(i,fields)=>posts.doc(ids[i]).update(fields),
  undo:async()=>{
   const cleanup=db.batch()
   for(const id of ids.slice(1))cleanup.delete(posts.doc(id))
   for(const d of initial)cleanup.set(d.ref,d.data())
   await cleanup.commit()
  }}
}
export async function load(p) {
 await p.goto('/community',{waitUntil:'domcontentloaded'})
 await p.locator('.tm-feed [data-feed-id]').first().waitFor()
}
